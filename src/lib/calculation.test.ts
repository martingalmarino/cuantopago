import { describe, expect, it } from 'vitest';
import { calculate, monthlyMinorDisplay } from './calculation';
import { choicesAreValid, overlapWarnings, savingsDelta, summarizeBudget, withEntryEnabled } from './budget';
import { plans, quotePlan, services } from './catalog';
import type { BudgetEntry, BudgetState, CalculationInput, TaxRule } from './types';

/**
 * Fixtures sintéticos. No representan precios ni alícuotas vigentes en Argentina.
 */

function rule(overrides: Partial<TaxRule> & Pick<TaxRule, 'id'>): TaxRule {
  return {
    version: 'test',
    effectiveFrom: '2020-01-01',
    effectiveTo: null,
    jurisdiction: 'XX',
    chargeType: 'vat',
    label: 'Impuesto de prueba',
    rateBasisPoints: 1000,
    fixedAmountMinor: null,
    inclusion: 'add-when-excluded',
    appliesToTaxInclusion: ['excluded'],
    requiresFlags: [],
    unresolvedIfFlagsUnknown: false,
    exclusiveGroup: 'vat',
    priority: 1,
    sourceUrl: 'https://example.test/rule',
    verifiedAt: '2026-10-01',
    freshnessDays: 30,
    note: 'Regla sintética.',
    ...overrides,
  };
}

function input(overrides: Partial<CalculationInput> = {}): CalculationInput {
  return {
    label: 'Plan de prueba',
    amountMinor: 10000,
    currency: 'ARS',
    billingPeriodMonths: 1,
    taxInclusion: 'excluded',
    otherChargesNoted: false,
    ruleIds: ['vat'],
    priceVerifiedAt: '2026-10-01',
    priceSourceUrl: 'https://example.test/price',
    rules: [rule({ id: 'vat' })],
    asOf: '2026-10-08',
    fxArsPerUsdMinor: null,
    fxSource: null,
    fxVerifiedAt: null,
    flags: {},
    userReportedFinalMinor: null,
    userReportedMonths: null,
    ...overrides,
  };
}

function entry(overrides: Partial<BudgetEntry> = {}): BudgetEntry {
  const quote = calculate(input());
  return {
    id: 'e1',
    kind: 'catalog',
    serviceId: 'demo',
    planId: 'demo-plan',
    customName: null,
    category: 'series',
    quote,
    catalogRevision: 'test',
    billingIntervalMonths: 1,
    enabled: true,
    userReportedFinalMinor: null,
    archived: false,
    addedAt: '2026-10-08',
    ...overrides,
  };
}

describe('calculate', () => {
  it('no vuelve a sumar un impuesto ya incluido', () => {
    const result = calculate(input({ taxInclusion: 'included', amountMinor: 12100 }));
    expect(result.lines.some((line) => line.kind === 'added')).toBe(false);
    expect(result.lines.some((line) => line.kind === 'included')).toBe(true);
    expect(result.periodTotalMinor).toBe(12100);
  });

  it('separa la conversión de un precio en dólares del cargo en pesos', () => {
    const ars = calculate(input({ amountMinor: 10000, currency: 'ARS' }));
    const usd = calculate(
      input({
        amountMinor: 100,
        currency: 'USD',
        fxArsPerUsdMinor: 100000,
        fxSource: 'user',
        fxVerifiedAt: '2026-10-08',
        ruleIds: [],
        rules: [],
      }),
    );
    expect(ars.periodTotalMinor).toBe(11000);
    expect(usd.fxLabel).toBe('Tipo de cambio ingresado por vos');
    expect(usd.simulated).toBe(true);
    expect(usd.lines.find((line) => line.kind === 'conversion')?.amountMinor).toBe(100000);
    expect(usd.periodTotalMinor).not.toBe(ars.periodTotalMinor);
  });

  it('no trata una tasa desconocida o vencida como cero', () => {
    const unknown = calculate(
      input({
        rules: [rule({ id: 'vat', rateBasisPoints: null })],
      }),
    );
    expect(unknown.periodTotalMinor).toBe(10000);
    expect(unknown.status).toBe('partial');
    expect(unknown.missing.length).toBeGreaterThan(0);

    const stale = calculate(
      input({
        rules: [rule({ id: 'vat', verifiedAt: '2026-01-01', rateBasisPoints: 1000 })],
        asOf: '2026-10-08',
      }),
    );
    expect(stale.lines.find((line) => line.kind === 'added')?.amountMinor).toBe(1000);
    expect(stale.staleTax).toBe(true);
    expect(stale.status).toBe('partial');
  });

  it('elige una sola regla cuando se superponen y respeta la vigencia', () => {
    const overlap = calculate(
      input({
        ruleIds: ['old', 'new'],
        rules: [
          rule({ id: 'old', priority: 1, rateBasisPoints: 1000, exclusiveGroup: 'vat' }),
          rule({ id: 'new', priority: 2, rateBasisPoints: 2000, exclusiveGroup: 'vat' }),
        ],
      }),
    );
    const added = overlap.lines.filter((line) => line.kind === 'added');
    expect(added).toHaveLength(1);
    expect(added[0]?.amountMinor).toBe(2000);

    const before = calculate(
      input({
        asOf: '2019-12-31',
        rules: [rule({ id: 'vat', effectiveFrom: '2020-01-01', effectiveTo: '2020-06-30' })],
      }),
    );
    const lastDay = calculate(
      input({
        asOf: '2020-06-30',
        priceVerifiedAt: '2020-06-30',
        rules: [rule({ id: 'vat', effectiveFrom: '2020-01-01', effectiveTo: '2020-06-30', verifiedAt: '2020-06-30' })],
      }),
    );
    const after = calculate(
      input({
        asOf: '2020-07-01',
        rules: [rule({ id: 'vat', effectiveFrom: '2020-01-01', effectiveTo: '2020-06-30' })],
      }),
    );
    expect(before.lines.some((line) => line.kind === 'added')).toBe(false);
    expect(lastDay.lines.some((line) => line.kind === 'added')).toBe(true);
    expect(after.lines.some((line) => line.kind === 'added')).toBe(false);
  });

  it('no grava de nuevo un importe final informado', () => {
    const result = calculate(input({ userReportedFinalMinor: 5000, userReportedMonths: 1 }));
    expect(result.status).toBe('user-reported');
    expect(result.periodTotalMinor).toBe(5000);
    expect(result.lines.some((line) => line.kind === 'added')).toBe(false);
  });

  it('normaliza un plan anual al mes', () => {
    const result = calculate(input({ amountMinor: 12000, billingPeriodMonths: 12, ruleIds: [], rules: [] }));
    expect(monthlyMinorDisplay(result)).toBe(1000);
    expect(result.periodTotalMinor).toBe(12000);
  });

  it('asume que precios USD con taxInclusion unknown excluyen impuestos', () => {
    const result = calculate(
      input({
        amountMinor: 100,
        currency: 'USD',
        taxInclusion: 'unknown',
        fxArsPerUsdMinor: 100000,
        fxSource: 'user',
        ruleIds: ['vat'],
        rules: [rule({ id: 'vat', rateBasisPoints: 2100 })],
      }),
    );
    expect(result.assumptions.some((a) => a.includes('asumimos que el precio publicado no incluye impuestos'))).toBe(true);
    expect(result.lines.find((line) => line.id === 'added-vat')?.amountMinor).toBe(21000);
  });

  it('aplica flags por defecto según escenario de pago', () => {
    const perception = rule({
      id: 'perception',
      inclusion: 'add-when-flags-match',
      requiresFlags: ['paysInArs', 'accessesMulc', 'providerNotExcludedByRg5677'],
      unresolvedIfFlagsUnknown: true,
      rateBasisPoints: 3000,
    });
    
    const cardScenario = calculate(
      input({
        ruleIds: ['perception'],
        rules: [perception],
        flags: { paysInArs: true, accessesMulc: true, providerNotExcludedByRg5677: true },
      }),
    );
    expect(cardScenario.lines.find((line) => line.id === 'added-perception')?.amountMinor).toBe(3000);
    
    const usdScenario = calculate(
      input({
        ruleIds: ['perception'],
        rules: [perception],
        flags: { paysInArs: false, accessesMulc: false, providerNotExcludedByRg5677: false },
      }),
    );
    expect(usdScenario.lines.find((line) => line.id === 'added-perception')).toBeUndefined();
  });
});

describe('presupuesto', () => {
  it('redondea el total una sola vez y marca parciales', () => {
    const annual = entry({
      id: 'a',
      quote: calculate(input({ amountMinor: 100, billingPeriodMonths: 12, ruleIds: [], rules: [], taxInclusion: 'included' })),
      billingIntervalMonths: 12,
    });
    const annualTwo = entry({
      id: 'b',
      quote: calculate(input({ amountMinor: 100, billingPeriodMonths: 12, ruleIds: [], rules: [], taxInclusion: 'included' })),
      billingIntervalMonths: 12,
    });
    const totals = summarizeBudget([annual, annualTwo]);
    expect(totals.knownMonthlyDisplayMinor).toBe(17);
    expect(totals.projectionDisplayMinor).toBe(divProjection(totals));

    const partial = entry({
      id: 'p',
      quote: calculate(input({ rules: [rule({ id: 'vat', rateBasisPoints: null })] })),
    });
    const mixed = summarizeBudget([partial]);
    expect(mixed.status).toBe('partial');
    expect(mixed.unresolvedCount).toBe(1);
    expect(mixed.knownMonthlyDisplayMinor).toBe(10000);
  });

  it('no afirma un ahorro cerrado si hay datos incompletos y no muta el escenario', () => {
    const baseline: BudgetState = {
      version: 1,
      monthlyBudgetMinor: null,
      entries: [entry({ quote: calculate(input({ rules: [rule({ id: 'vat', rateBasisPoints: null })] })) })],
    };
    const scenario = withEntryEnabled(baseline, 'e1', false);
    expect(baseline.entries[0]?.enabled).toBe(true);
    expect(scenario.entries[0]?.enabled).toBe(false);
    const delta = savingsDelta(baseline, scenario);
    expect(delta.definitive).toBe(false);
  });

  it('cierra el ahorro cuando el escenario queda en cero y no hay cargos pendientes', () => {
    const baseline: BudgetState = {
      version: 1,
      monthlyBudgetMinor: null,
      entries: [entry({ userReportedFinalMinor: 1200000, quote: calculate(input({ userReportedFinalMinor: 1200000 })) })],
    };
    const scenario = withEntryEnabled(baseline, 'e1', false);
    const delta = savingsDelta(baseline, scenario);
    expect(delta.definitive).toBe(true);
    expect(delta.baselineMinor).toBe(1200000);
    expect(delta.scenarioMinor).toBe(0);
    expect(delta.differenceMinor).toBe(1200000);
    expect(baseline.entries[0]?.enabled).toBe(true);
  });
});

describe('catálogo ampliado', () => {
  it('importa 114 servicios sin ids repetidos', () => {
    expect(services).toHaveLength(114);
    expect(new Set(services.map((service) => service.id)).size).toBe(114);
    expect(new Set(services.map((service) => service.slug)).size).toBe(114);
    expect(new Set(plans.map((plan) => plan.id)).size).toBe(plans.length);
  });

  it('no suma la percepción del 30% a World of Warcraft y sí se la suma a FACEIT', () => {
    const wow = plans.find((item) => item.id === 'world-of-warcraft-monthly');
    const faceit = plans.find((item) => item.id === 'faceit-premium-monthly');
    if (!wow || !faceit) throw new Error('faltan los planes de juegos');
    const options = { asOf: '2026-10-26', paymentScenario: 'card-ars' as const, provinceId: 'CABA' };
    const wowQuote = quotePlan(wow, options);
    const faceitQuote = quotePlan(faceit, options);
    const perception = (quote: ReturnType<typeof quotePlan>) =>
      quote.lines.some((line) => line.id === 'added-ar-percepcion-rg5617');
    expect(perception(wowQuote)).toBe(false);
    expect(perception(faceitQuote)).toBe(true);
  });

  it('no suma la percepción del 30% a Fortnite Crew ni a Ubisoft+, y sí se la suma a Roblox Plus', () => {
    const fortnite = plans.find((item) => item.id === 'fortnite-crew-monthly');
    const ubisoft = plans.find((item) => item.id === 'ubisoft-plus-classics-monthly');
    const roblox = plans.find((item) => item.id === 'roblox-plus-monthly');
    if (!fortnite || !ubisoft || !roblox) throw new Error('faltan los planes nuevos de juegos');
    const options = { asOf: '2026-11-02', paymentScenario: 'card-ars' as const, provinceId: 'CABA' };
    const perception = (quote: ReturnType<typeof quotePlan>) =>
      quote.lines.some((line) => line.id === 'added-ar-percepcion-rg5617');
    expect(perception(quotePlan(fortnite, options))).toBe(false);
    expect(perception(quotePlan(ubisoft, options))).toBe(false);
    expect(perception(quotePlan(roblox, options))).toBe(true);
  });

  it('cobra Flow+ una sola vez y exige exactamente dos elecciones', () => {
    const plan = plans.find((item) => item.id === 'flow-plus');
    if (!plan) throw new Error('falta flow-plus');
    const quote = quotePlan(plan, { asOf: '2026-10-08' });
    expect(quote.periodTotalMinor).toBe(8_748_000);
    expect(quote.lines.filter((line) => line.kind === 'base' || line.kind === 'added')).toHaveLength(1);
    expect(choicesAreValid(plan, ['netflix-premium', 'disney-plus-premium'])).toBe(true);
    expect(choicesAreValid(plan, ['netflix-premium', 'disney-plus-premium', 'hbo-pack'])).toBe(false);
    expect(choicesAreValid(plan, ['netflix-premium'])).toBe(false);
  });

  it('no anula un iCloud+ guardado cuando aparece Apple One', () => {
    const plan = plans.find((item) => item.id === 'apple-one-individual');
    if (!plan) throw new Error('falta apple one');
    const saved = [entry({ id: 'cloud', serviceId: 'icloud-plus', planId: 'icloud-2tb' })];
    const before = saved.map((item) => item.quote.periodTotalMinor);
    expect(overlapWarnings(saved, plan)).toHaveLength(1);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.quote.periodTotalMinor).toBe(before[0]);
    expect(saved[0]?.enabled).toBe(true);
  });

  it('muestra Microsoft Personal anual como 37.199 por año y 3.099,92 por mes, con impuesto sin resolver', () => {
    const plan = plans.find((item) => item.id === 'microsoft-365-personal-annual');
    if (!plan) throw new Error('falta el anual');
    const quote = quotePlan(plan, { asOf: '2026-10-08' });
    expect(plan.amountMinor).toBe(3_719_900);
    expect(quote.periodTotalMinor).toBe(3_719_900);
    expect(monthlyMinorDisplay(quote)).toBe(309_992);
    expect(quote.status).toBe('partial');
    expect(plan.taxInclusion).toBe('unknown');
    expect(plan.taxRuleIds).toEqual([]);
  });

  it('anualiza un ciclo sintético de 30 días y no publica ese importe', () => {
    const result = calculate(input({
      amountMinor: 300_000,
      billingPeriodMonths: 1,
      billingIntervalDays: 30,
      taxInclusion: 'included',
      ruleIds: [],
      rules: [],
    }));
    expect(monthlyMinorDisplay(result)).toBe(304_167);
    expect(result.assumptions.some((line) => line.includes('365'))).toBe(true);
    expect(plans.some((plan) => plan.currency === 'ARS' && (plan.amountMinor === 300_000 || plan.amountMinor === 3000))).toBe(false);
  });

  it('no convierte un precio nulo en cero ni guarda el USD 20 de ChatGPT como pesos', () => {
    const max20x = plans.find((plan) => plan.id === 'claude-max-20x');
    expect(max20x?.currency).toBe('USD');
    expect(max20x?.amountMinor).toBe(20_000);
    expect(max20x?.amountMinor).not.toBe(0);
    const plus = plans.find((plan) => plan.id === 'chatgpt-plus');
    expect(plus?.currency).toBe('USD');
    expect(plus?.amountMinor).toBe(2000);
    expect(plans.some((plan) => plan.serviceId === 'chatgpt' && plan.currency === 'ARS')).toBe(false);
  });

  it('no grava de nuevo un importe final de la persona', () => {
    const result = calculate(input({ userReportedFinalMinor: 1_200_000, taxInclusion: 'excluded', ruleIds: ['vat'] }));
    expect(result.periodTotalMinor).toBe(1_200_000);
    expect(result.lines.some((line) => line.kind === 'added')).toBe(false);
  });

  it('planes con taxInclusion included no tienen ar-iva-digital-21 en taxRuleIds', () => {
    const withDoubleIva = plans.filter((plan) => 
      plan.taxInclusion === 'included' && plan.taxRuleIds.includes('ar-iva-digital-21')
    );
    expect(withDoubleIva).toHaveLength(0);
    
    const includedPlans = plans.filter((plan) => plan.taxInclusion === 'included');
    expect(includedPlans.length).toBeGreaterThan(0);
  });

  it('calcula IIBB provincial sobre base neta de IVA', () => {
    const mockProvinces = [
      {
        id: 'CABA',
        name: 'CABA',
        rateBasisPoints: 200,
        verifiedAt: '2026-10-16',
        sourceUrl: 'https://example.com',
        verificationStatus: 'verified-by-secondary-source' as const,
        officialReference: 'Res. AGIP 312/2019',
        note: 'Test',
      },
    ];

    // Precio sin IVA
    const excluded = calculate(
      input({
        amountMinor: 10000,
        taxInclusion: 'excluded',
        ruleIds: [],
        rules: [],
        provinceId: 'CABA',
        iibbProvinces: mockProvinces,
      }),
    );
    const iibbLineExcluded = excluded.lines.find((line) => line.id === 'added-iibb-CABA');
    expect(iibbLineExcluded?.amountMinor).toBe(200); // 10000 * 0.02 = 200

    // Precio con IVA incluido - debe dividir por 1.21
    const included = calculate(
      input({
        amountMinor: 12100,
        taxInclusion: 'included',
        ruleIds: [],
        rules: [],
        provinceId: 'CABA',
        iibbProvinces: mockProvinces,
      }),
    );
    const iibbLineIncluded = included.lines.find((line) => line.id === 'added-iibb-CABA');
    expect(iibbLineIncluded?.amountMinor).toBe(200); // (12100 / 1.21) * 0.02 = 10000 * 0.02 = 200
  });
});

function divProjection(totals: { knownMonthly: { n: number; d: number }; projectionDisplayMinor: number }): number {
  expect(totals.projectionDisplayMinor).toBe(200);
  return totals.projectionDisplayMinor;
}
