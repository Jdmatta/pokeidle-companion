import { describe, expect, it } from 'vitest';
import { parsePokemonModalText } from '../src/core/parser/pokemon-parser';
import { parseGameHudText } from '../src/core/parser/telemetry-parser';

describe('Automatic DOM Sheet & HUD Parsers', () => {
  it('parses a standard Pokemon modal opened in-game', () => {
    const sample = `
      Charizard
      Nv 120
      FIRE · FLYING
      Potência: P4
      Qualidade: 1,452 (Rara)
      IV: 148 / 192
      HP 28 · ATK 25 · DEF 22 · SP.ATK 30 · SP.DEF 21 · SPD 22
      Nota: N= 6,15
      Z-Move E: FIRE
      TM AoE
    `;
    const parsed = parsePokemonModalText(sample);
    expect(parsed).not.toBeNull();
    expect(parsed!.species).toBe('Charizard');
    expect(parsed!.level).toBe(120);
    expect(parsed!.types).toEqual(['FIRE', 'FLYING']);
    expect(parsed!.potency).toBe(4);
    expect(parsed!.quality).toBeCloseTo(1.452, 3);
    expect(parsed!.ivTotal).toBe(148);
    expect(parsed!.ivs?.speed).toBe(22);
    expect(parsed!.note).toBeCloseTo(6.15, 2);
    expect(parsed!.zMove).toEqual({ type: 'FIRE', category: 'E' });
    expect(parsed!.hasAoE).toBe(true);
  });

  it('parses Legendary INESTIMÁVEL / GLITCH and Shiny P5 sheets', () => {
    const sample = `
      ✨ Mewtwo
      Lv 100
      PSYCHIC
      P5
      Qualidade 1,720
      IV 175/192
      INESTIMÁVEL
      GLITCH
      F: PSYCHIC
    `;
    const parsed = parsePokemonModalText(sample);
    expect(parsed).not.toBeNull();
    expect(parsed!.species).toBe('Mewtwo');
    expect(parsed!.isShiny).toBe(true);
    expect(parsed!.isLegendary).toBe(true);
    expect(parsed!.potency).toBe(5);
    expect(parsed!.note).toBeNull();
    expect(parsed!.noteLabel).toBe('INESTIMÁVEL');
  });

  it('parses Copiar p/ ChatGPT text format', () => {
    const gptCopy = `
      Espécie: Bulbasaur
      Nível: 18
      Tipos: GRASS / POISON
      Potência: P1
      Qualidade: 1,600
      IVs: HP 27, ATK 27, DEF 27, SP.ATK 27, SP.DEF 27, SPD 27 (Total: 162)
      Nota N= 4,20
    `;
    const parsed = parsePokemonModalText(gptCopy);
    expect(parsed).not.toBeNull();
    expect(parsed!.species).toBe('Bulbasaur');
    expect(parsed!.level).toBe(18);
    expect(parsed!.quality).toBeCloseTo(1.6, 3);
    expect(parsed!.ivTotal).toBe(162);
    expect(parsed!.isStarter).toBe(true);
  });

  it('returns null for non-Pokemon modals, empty strings, and giant noise', () => {
    expect(parsePokemonModalText('')).toBeNull();
    expect(parsePokemonModalText('Configurações Áudio HUD Desempenho Modo Economia')).toBeNull();
    expect(parsePokemonModalText('Chat Mundo: alguém vendendo Fire Stone?')).toBeNull();
    const giant = 'x'.repeat(100_000);
    expect(parsePokemonModalText(giant)).toBeNull();
  });

  it('extracts live telemetry from game HUD text', () => {
    const hud = `
      AshKetchum
      Nv. 10
      Hunt: Rota 1 (Nv 12)
      Dia Chuvoso
      XP/h: 45.200
      Gold/h: 120.500
      Abates/h: 340
    `;
    const t = parseGameHudText(hud);
    expect(t.trainerLevel).toBe(10);
    expect(t.seasonalDayName).toBe('Dia Chuvoso');
    expect(t.seasonalType).toBe('WATER');
    expect(t.xpPerHour).toBe(45200);
    expect(t.goldPerHour).toBe(120500);
    expect(t.killsPerHour).toBe(340);

    const dc = parseGameHudText('Conta aberta em outro lugar. Clique em Jogar aqui.');
    expect(dc.disconnected).toBe(true);

    const center = parseGameHudText('Centro Pokemon - Enfermeira Joy - Curar equipe');
    expect(center.inPokemonCenter).toBe(true);
  });
});
