/**
 * Generates a self-contained main-world script injected via Electron's
 * webFrame.executeJavaScript() at document_start (before app.js opens its WebSocket).
 *
 * It observes PokeIdle's own authenticated WebSocket to read exact trainer state
 * (gold, level, huntSlug, noCentro, items, balls, seasonal day, catalog) and
 * executes polite rate-limited game commands directly via ws.send():
 *   - { t: 'centro.curar' }
 *   - { t: 'shop.buy', kind: 'item' | 'ball', id, qty }
 *   - { t: 'hunt.select', slug }
 *
 * Communication with the isolated preload uses same-origin window.postMessage.
 */
export function buildMainWorldWsBridgeScript(): string {
  return `(() => {
  if (window.__pokeidleCompanionWsBridge) return;
  window.__pokeidleCompanionWsBridge = true;

  const ORIGIN = window.location.origin;
  const NativeWebSocket = window.WebSocket;
  if (typeof NativeWebSocket !== 'function') return;

  let activeWs = null;
  let mergedCampos = null;
  let lastCatalog = null;
  const attachedSockets = new WeakSet();
  const waiters = new Set();

  function postToPreload(payload) {
    try {
      window.postMessage(Object.assign({ __pokeidleBridge: 'from-page' }, payload), ORIGIN);
    } catch {}
  }

  function isGameSocket(url) {
    try {
      const parsed = new URL(String(url), window.location.href);
      return (
        parsed.host === window.location.host ||
        parsed.hostname === 'pokeidle.io' ||
        parsed.hostname.endsWith('.pokeidle.io')
      );
    } catch {
      return false;
    }
  }

  function compactLive(src, isTwitch) {
    if (!src || typeof src !== 'object') return null;
    return {
      vinculado: Boolean(src.vinculado ?? Boolean(src.login)),
      login: src.login ? String(src.login) : null,
      pct: Number(src.pct) || 15,
      bonus: src.bonus && typeof src.bonus === 'object' ? {
        xp: Number(src.bonus.xp) || 0,
        captura: Number(src.bonus.captura) || 0,
        shiny: Number(src.bonus.shiny) || 0
      } : {},
      recompensas: Array.isArray(src.recompensas)
        ? src.recompensas.map((r) => ({ tipo: String(r.tipo || ''), custo: Number(r.custo) || 0 }))
        : [],
      oficiais: Array.isArray(src.oficiais)
        ? src.oficiais.slice(0, 60).map((o) => ({
            login: isTwitch ? String(o.login || '') : undefined,
            slug: !isTwitch ? String(o.slug || o.login || '') : undefined,
            nome: String(o.nome || o.login || o.slug || ''),
            aoVivo: Boolean(o.aoVivo),
            ativo: Boolean(o.ativo),
            espectadores: Number(o.espectadores) || 0
          }))
        : []
    };
  }

  function compactActivePokemon(c) {
    if (!c || typeof c !== 'object') return undefined;
    const raw =
      c.ativo ||
      c.pokemonAtivo ||
      (Array.isArray(c.equipe) && c.equipe.length > 0 ? c.equipe[0] : null) ||
      (Array.isArray(c.team) && c.team.length > 0 ? c.team[0] : null);
    if (!raw || typeof raw !== 'object') return undefined;
    const species = String(raw.nome || raw.name || raw.especie || raw.species || '').trim();
    if (!species) return undefined;
    const rawTypes = Array.isArray(raw.tipos)
      ? raw.tipos
      : Array.isArray(raw.types)
        ? raw.types
        : [raw.tipo1 || raw.type1 || raw.tipo || raw.type, raw.tipo2 || raw.type2].filter(Boolean);
    return {
      species,
      level: typeof raw.level === 'number' ? raw.level : typeof raw.nivel === 'number' ? raw.nivel : null,
      types: rawTypes.map((t) => String(t).toUpperCase()).slice(0, 2),
      potency: typeof raw.potencia === 'number' ? raw.potencia : typeof raw.potency === 'number' ? raw.potency : undefined,
      quality: typeof raw.qualidade === 'number' ? raw.qualidade : typeof raw.quality === 'number' ? raw.quality : undefined,
      isShiny: Boolean(raw.shiny || raw.isShiny),
      kills: typeof raw.abates === 'number' ? raw.abates : typeof raw.kills === 'number' ? raw.kills : undefined
    };
  }

  function compactEstado(c) {
    if (!c || typeof c !== 'object') return null;
    return {
      level: c.level,
      gold: c.gold,
      huntSlug: c.huntSlug ?? null,
      noCentro: Boolean(c.noCentro),
      balls: c.balls && typeof c.balls === 'object' ? Object.assign({}, c.balls) : undefined,
      items: c.items && typeof c.items === 'object' ? Object.assign({}, c.items) : undefined,
      diaSazonal: c.diaSazonal ?? null,
      casa: c.casa ? { dentro: Boolean(c.casa.dentro) } : null,
      boss: c.boss ? { arena: Boolean(c.boss.arena) } : null,
      mistico: Boolean(c.mistico),
      safari: c.safari ? { dentro: Boolean(c.safari.dentro) } : null,
      torre: Boolean(c.torre),
      activePokemon: compactActivePokemon(c),
      twitch: c.twitch !== undefined ? compactLive(c.twitch, true) : undefined,
      kick: c.kick !== undefined ? compactLive(c.kick, false) : undefined
    };
  }

  function mergeEstadoDelta(parcial) {
    if (!parcial || typeof parcial !== 'object') return mergedCampos;
    const cheio = Boolean(parcial.cheio);
    const resto = {};
    for (const k of Object.keys(parcial)) {
      if (
        k === 'cheio' ||
        k === 'pokemons' ||
        k === 'pkMud' ||
        k === 'pkParcial' ||
        k === 'pkFora' ||
        k === 'dexMud' ||
        k === 'dexFora'
      ) {
        continue;
      }
      resto[k] = parcial[k];
    }
    if (cheio || !mergedCampos) {
      mergedCampos = resto;
    } else {
      Object.assign(mergedCampos, resto);
    }
    return mergedCampos;
  }

  function notifyWaiters(eventType, data) {
    for (const fn of Array.from(waiters)) {
      try {
        fn(eventType, data);
      } catch {}
    }
  }

  function handleIncomingRaw(rawData) {
    if (typeof rawData !== 'string') return;
    let m;
    try {
      m = JSON.parse(rawData);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'welcome') {
      const hunts = Array.isArray(m.hunts)
        ? m.hunts.map((h) => ({
            slug: h && h.slug ? String(h.slug) : '',
            nome: h && (h.nome || h.name) ? String(h.nome || h.name) : '',
            nivel: Number((h && (h.nivel ?? h.level)) || 1),
            tipos: Array.isArray(h && h.tipos)
              ? h.tipos.map((t) => String(t).toUpperCase()).slice(0, 2)
              : Array.isArray(h && h.types)
                ? h.types.map((t) => String(t).toUpperCase()).slice(0, 2)
                : h && h.tipo
                  ? [String(h.tipo).toUpperCase()]
                  : undefined,
            regiao: h && (h.regiao || h.region) ? String(h.regiao || h.region) : undefined,
            outland: Boolean(h && (h.outland || h.isOutland))
          }))
        : [];
      const catalogoBolas = Array.isArray(m.catalogoBolas)
        ? m.catalogoBolas.map((b) => ({
            id: Number(b.id),
            nome: String(b.nome || b.name || ''),
            priceGold: Number(b.priceGold || 0),
            compravel: b.compravel !== false
          }))
        : [];
      const itensNossos = Array.isArray(m.itensNossos)
        ? m.itensNossos
            .filter((i) => i && (i.category === 'heal' || i.category === 'revive') && Number(i.npcPrice) > 0)
            .map((i) => ({
              id: Number(i.id),
              name: String(i.name || i.nome || ''),
              category: String(i.category || ''),
              npcPrice: Number(i.npcPrice || 0)
            }))
        : [];
      lastCatalog = { hunts, catalogoBolas, itensNossos };
      if (m.estado) mergeEstadoDelta(m.estado);
      postToPreload({
        type: 'welcome',
        catalog: lastCatalog,
        estado: compactEstado(mergedCampos)
      });
      notifyWaiters('estado', mergedCampos);
      return;
    }

    if (m.t === 'estado' && m.estado) {
      mergeEstadoDelta(m.estado);
      postToPreload({
        type: 'estado',
        estado: compactEstado(mergedCampos)
      });
      notifyWaiters('estado', mergedCampos);
      return;
    }

    if (m.t === 'erro') {
      const errMsg = String(m.msg || m.chave || 'Erro retornado pelo servidor');
      postToPreload({ type: 'server-error', error: errMsg, chave: m.chave || null });
      notifyWaiters('erro', errMsg);
    }
  }

  function attachSocket(ws) {
    if (!ws || attachedSockets.has(ws)) return;
    attachedSockets.add(ws);
    activeWs = ws;

    postToPreload({ type: 'ws-status', connected: ws.readyState === 1 });

    ws.addEventListener('open', () => {
      activeWs = ws;
      postToPreload({ type: 'ws-status', connected: true });
    });

    ws.addEventListener('close', () => {
      if (activeWs === ws) {
        postToPreload({ type: 'ws-status', connected: false });
      }
    });

    ws.addEventListener('message', (ev) => {
      activeWs = ws;
      handleIncomingRaw(ev.data);
    });
  }

  // Primary hook: wrap WebSocket constructor before app.js connects
  function WrappedWebSocket(url, protocols) {
    const ws =
      protocols !== undefined
        ? new NativeWebSocket(url, protocols)
        : new NativeWebSocket(url);
    if (isGameSocket(url)) {
      attachSocket(ws);
    }
    return ws;
  }
  WrappedWebSocket.prototype = NativeWebSocket.prototype;
  WrappedWebSocket.CONNECTING = NativeWebSocket.CONNECTING;
  WrappedWebSocket.OPEN = NativeWebSocket.OPEN;
  WrappedWebSocket.CLOSING = NativeWebSocket.CLOSING;
  WrappedWebSocket.CLOSED = NativeWebSocket.CLOSED;
  Object.setPrototypeOf(WrappedWebSocket, NativeWebSocket);
  window.WebSocket = WrappedWebSocket;

  // Backup hook: capture any already-open game socket on its next ping/send
  const nativeSend = NativeWebSocket.prototype.send;
  NativeWebSocket.prototype.send = function patchedSend(data) {
    if (this && this.url && isGameSocket(this.url) && !attachedSockets.has(this)) {
      attachSocket(this);
    }
    return nativeSend.call(this, data);
  };

  function waitForCondition(checkFn, timeoutMs) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        waiters.delete(onEvent);
        resolve(result);
      };
      const onEvent = (eventType, data) => {
        if (eventType === 'erro') {
          finish({ ok: false, error: String(data || 'Erro no servidor') });
          return;
        }
        const matched = checkFn(data);
        if (matched) {
          finish(matched);
        }
      };
      const timer = setTimeout(() => {
        finish({ ok: true, timedOut: true });
      }, timeoutMs);
      waiters.add(onEvent);
    });
  }

  async function executeBridgeAction(action) {
    if (!activeWs || activeWs.readyState !== 1) {
      return { ok: false, error: 'ws_not_open' };
    }

    if (action.type === 'HEAL_TEAM') {
      const waitPromise = waitForCondition(() => ({ ok: true, confirmed: true }), 1400);
      nativeSend.call(activeWs, JSON.stringify({ t: 'centro.curar' }));
      const res = await waitPromise;
      return Object.assign({ mode: 'ws' }, res);
    }

    if (action.type === 'SHOP_BUY') {
      const kind = action.kind === 'ball' ? 'ball' : 'item';
      const id = Number(action.id);
      const qty = Math.max(1, Math.min(9999, Math.floor(Number(action.qty) || 0)));
      if (!Number.isFinite(id) || qty <= 0) {
        return { ok: false, error: 'invalid_buy_params' };
      }

      const beforeGold = typeof mergedCampos?.gold === 'number' ? mergedCampos.gold : null;
      const bucket = kind === 'ball' ? mergedCampos?.balls : mergedCampos?.items;
      const beforeQty = bucket && typeof bucket[id] === 'number' ? bucket[id] : null;

      const waitPromise = waitForCondition((state) => {
        if (!state) return null;
        const afterGold = typeof state.gold === 'number' ? state.gold : null;
        const nextBucket = kind === 'ball' ? state.balls : state.items;
        const afterQty = nextBucket && typeof nextBucket[id] === 'number' ? nextBucket[id] : null;
        const goldChanged = beforeGold !== null && afterGold !== null && afterGold !== beforeGold;
        const qtyChanged = beforeQty !== null && afterQty !== null && afterQty !== beforeQty;
        if (goldChanged || qtyChanged) {
          return {
            ok: true,
            confirmed: true,
            goldBefore: beforeGold,
            goldAfter: afterGold,
            qtyBefore: beforeQty,
            qtyAfter: afterQty
          };
        }
        return null;
      }, 2600);

      nativeSend.call(activeWs, JSON.stringify({ t: 'shop.buy', kind, id, qty }));
      const res = await waitPromise;
      const finalGold = typeof mergedCampos?.gold === 'number' ? mergedCampos.gold : null;
      const finalBucket = kind === 'ball' ? mergedCampos?.balls : mergedCampos?.items;
      const finalQty = finalBucket && typeof finalBucket[id] === 'number' ? finalBucket[id] : null;
      return Object.assign(
        {
          mode: 'ws',
          goldBefore: beforeGold,
          goldAfter: finalGold,
          qtyBefore: beforeQty,
          qtyAfter: finalQty
        },
        res
      );
    }

    if (action.type === 'HUNT_SELECT') {
      const slug = String(action.slug || '').trim();
      if (!slug) return { ok: false, error: 'empty_slug' };

      if (mergedCampos && !mergedCampos.noCentro && mergedCampos.huntSlug === slug) {
        return { ok: true, mode: 'ws', alreadyThere: true, slug };
      }

      const waitPromise = waitForCondition((state) => {
        if (state && !state.noCentro && state.huntSlug === slug) {
          return { ok: true, confirmed: true, slug };
        }
        return null;
      }, 2600);

      nativeSend.call(activeWs, JSON.stringify({ t: 'hunt.select', slug }));
      const res = await waitPromise;
      return Object.assign({ mode: 'ws', slug }, res);
    }

    return { ok: false, error: 'unknown_action' };
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || ev.origin !== ORIGIN) return;
    const msg = ev.data;
    if (!msg || msg.__pokeidleBridge !== 'to-page') return;

    if (msg.type === 'ping-state') {
      postToPreload({
        type: 'ws-status',
        connected: Boolean(activeWs && activeWs.readyState === 1)
      });
      if (lastCatalog || mergedCampos) {
        postToPreload({
          type: 'welcome',
          catalog: lastCatalog,
          estado: compactEstado(mergedCampos)
        });
      }
      return;
    }

    if (msg.type === 'exec' && msg.requestId && msg.action) {
      void executeBridgeAction(msg.action).then((result) => {
        postToPreload({
          type: 'exec-result',
          requestId: msg.requestId,
          result
        });
      });
    }
  });
})();`;
}
