import assert from 'node:assert/strict';
import test from 'node:test';

// In-memory localStorage polyfill
const memoryStore = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (key: string) => memoryStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memoryStore.set(key, value);
      },
      removeItem: (key: string) => {
        memoryStore.delete(key);
      },
      clear: () => {
        memoryStore.clear();
      },
    },
  },
  configurable: true,
});

import { competitionManagementService } from '../src/modules/competition/services/competitionManagementService';
import { prizeAndRulesService } from '../src/modules/competition/services/prizeAndRulesService';
import { calculateWinners } from '../src/modules/competition/utils/winnerEngine';
import type { CompetitionConfig } from '../src/modules/competition/types/competition';
import type { RecitationRecord } from '../src/modules/recitation/types';
import type { UserAccount } from '../src/types';

const adminActor = {
  actorId: 'usr-admin-1',
  actorName: 'Fatima Zahra',
  actorRole: 'admin' as const,
};

const studentActor = {
  actorId: 'student-1',
  actorName: 'Amina Rahman',
  actorRole: 'student' as const,
};

function makeStudent(id: string, name: string, groupName = 'Group A'): UserAccount {
  return {
    id,
    fullName: name,
    username: name.toLowerCase().replace(/\s+/g, ''),
    studentId: `DH-${id}`,
    role: 'student',
    status: 'active',
    groupName,
    createdAt: '2026-02-01T00:00:00Z',
    lastLoginAt: null,
  };
}

function makeRecord(params: {
  id: string;
  studentId: string;
  startPosition: number;
  endPosition: number;
  totalAyahs: number;
}): RecitationRecord {
  return {
    id: params.id,
    studentId: params.studentId,
    studentName: params.studentId,
    studentUsername: params.studentId,
    date: '2026-12-24',
    startTime: '06:00',
    endTime: '06:30',
    referenceMethod: 'surah_ayah',
    startPosition: params.startPosition,
    endPosition: params.endPosition,
    startSurah: 1,
    startAyah: 1,
    endSurah: 114,
    endAyah: 6,
    startPage: 1,
    endPage: 604,
    startJuz: 1,
    endJuz: 30,
    totalAyahs: params.totalAyahs,
    totalPages: 604,
    flag: 'normal',
    createdAt: '2026-12-24T06:30:00Z',
    updatedAt: '2026-12-24T06:30:00Z',
  };
}

function makeComp(id: string): CompetitionConfig {
  return {
    id,
    name: `Competition ${id}`,
    description: '',
    year: 2026,
    startDate: '2026-12-01',
    endDate: '2026-12-30',
    timeZone: 'Asia/Kolkata',
    status: 'active',
    participationMode: 'all_active',
    selectedGroupNames: [],
    selectedStudentIds: [],
    individualKhatmTarget: 1,
    rules: '',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

test('prize creation, editing, toggle, reorder, deletion, reassignment, and duplicate prevention', async () => {
  memoryStore.clear();

  const compA = await competitionManagementService.createCompetition(
    {
      name: 'Comp A',
      description: '',
      year: 2027,
      startDate: '2027-02-01',
      endDate: '2027-03-01',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 1,
    },
    adminActor,
  );
  const compB = await competitionManagementService.createCompetition(
    {
      name: 'Comp B',
      description: '',
      year: 2028,
      startDate: '2028-02-01',
      endDate: '2028-03-01',
      timeZone: 'Asia/Kolkata',
      participationMode: 'all_active',
      individualKhatmTarget: 1,
    },
    adminActor,
  );

  const p1 = await prizeAndRulesService.createPrize(
    {
      competitionId: compA.id,
      name: 'First Prize',
      position: 1,
      winnerCategory: 'overall_champion',
      description: 'Top Khatm winner',
      prizeType: 'trophy',
    },
    adminActor,
  );
  assert.equal(p1.prizeValue, undefined); // no hardcoded monetary amounts

  const p2 = await prizeAndRulesService.createPrize(
    {
      competitionId: compA.id,
      name: 'Second Prize',
      position: 2,
      winnerCategory: 'second_position',
      description: 'Runner-up',
      prizeType: 'gift',
      prizeValue: 'Custom Book Set',
    },
    adminActor,
  );

  // Duplicate name blocked
  await assert.rejects(
    prizeAndRulesService.createPrize(
      {
        competitionId: compA.id,
        name: 'first prize',
        position: 5,
        winnerCategory: 'ranking_prize',
        description: '',
        prizeType: 'certificate',
      },
      adminActor,
    ),
    /already exists/i,
  );

  // Duplicate active position blocked
  await assert.rejects(
    prizeAndRulesService.createPrize(
      {
        competitionId: compA.id,
        name: 'Another #1 Prize',
        position: 1,
        winnerCategory: 'ranking_prize',
        description: '',
        prizeType: 'custom',
      },
      adminActor,
    ),
    /already assigned/i,
  );

  // Duplicate unique winner category blocked
  await assert.rejects(
    prizeAndRulesService.createPrize(
      {
        competitionId: compA.id,
        name: 'Duplicate Champion',
        position: 4,
        winnerCategory: 'overall_champion',
        description: '',
        prizeType: 'trophy',
      },
      adminActor,
    ),
    /already assigned/i,
  );

  // Edit prize
  const edited = await prizeAndRulesService.updatePrize(
    p2.id,
    { name: 'Second Prize (Updated)', prizeType: 'certificate' },
    adminActor,
  );
  assert.equal(edited.name, 'Second Prize (Updated)');
  assert.equal(edited.prizeType, 'certificate');

  // Reorder prizes
  const reordered = await prizeAndRulesService.reorderPrizes(compA.id, [p2.id, p1.id], adminActor);
  assert.equal(reordered[0].id, p2.id);
  assert.equal(reordered[0].position, 1);
  assert.equal(reordered[1].id, p1.id);
  assert.equal(reordered[1].position, 2);

  // Toggle disable/enable
  const disabled = await prizeAndRulesService.togglePrizeActive(p2.id, false, adminActor);
  assert.equal(disabled.isActive, false);

  // Reassign disabled prize to compB
  const moved = await prizeAndRulesService.assignPrizeToCompetition(p2.id, compB.id, adminActor);
  assert.equal(moved.competitionId, compB.id);

  // Delete prize
  await prizeAndRulesService.deletePrize(moved.id, adminActor);
  const compBPrizes = await prizeAndRulesService.listPrizes(compB.id);
  assert.equal(compBPrizes.length, 0);
});

test('tie detection, shared positions, tie-breaking policies, and sequential Khatm preservation', async () => {
  memoryStore.clear();
  const comp = makeComp('comp-tie');

  const s1 = makeStudent('s1', 'Amina');
  const s2 = makeStudent('s2', 'Bilal');
  const s3 = makeStudent('s3', 'Caleb');
  const s4 = makeStudent('s4', 'Dina');

  const records: RecitationRecord[] = [
    // s1 & s2 have IDENTICAL 1 completed Khatm + 0 partial -> MUST SHARE rank #1
    makeRecord({ id: 'r1', studentId: 's1', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
    makeRecord({ id: 'r2', studentId: 's2', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
    // s3 has 1 completed Khatm + 10 partial (Wait: make s3 0 Khatms + 6235 partial to verify 6235 != 1 Khatm!)
    makeRecord({ id: 'r3', studentId: 's3', startPosition: 1, endPosition: 6235, totalAyahs: 6235 }),
    // s4 has 0 completed Khatms + 100 partial
    makeRecord({ id: 'r4', studentId: 's4', startPosition: 1, endPosition: 100, totalAyahs: 100 }),
  ];

  const prizes = [
    await prizeAndRulesService.createPrize(
      {
        competitionId: comp.id,
        name: 'First Prize',
        position: 1,
        winnerCategory: 'overall_champion',
        description: '',
        prizeType: 'trophy',
      },
      adminActor,
    ),
    await prizeAndRulesService.createPrize(
      {
        competitionId: comp.id,
        name: 'Special Effort',
        position: 10,
        winnerCategory: 'special_recognition',
        description: 'Does not affect ranking',
        prizeType: 'special_recognition',
        isSpecialRecognition: true,
      },
      adminActor,
    ),
  ];

  // Policy 1: khatm_then_partial_shared -> s1 & s2 share #1, s3 is #3 (0 Khatms!), s4 is #4
  const sharedRules = await prizeAndRulesService.saveRulesConfig(
    comp.id,
    {
      tieBreakPolicy: 'khatm_then_partial_shared',
      prizeEligibilityRule: 'Active students',
      requireMinCompletedKhatmsForPrize: 1,
      finalizationConditions: 'Review complete',
      allowSpecialRecognition: true,
    },
    adminActor,
  );
  const resShared = calculateWinners({
    competition: comp,
    rules: sharedRules,
    prizes,
    tieResolutions: [],
    allStudents: [s1, s2, s3, s4],
    allRecords: records,
  });

  assert.equal(resShared.tieGroups.length, 1);
  assert.equal(resShared.winners[0].displayRank, 1);
  assert.equal(resShared.winners[1].displayRank, 1);
  assert.equal(resShared.winners[0].isTied, true);
  assert.equal(resShared.winners[1].isTied, true);
  assert.equal(resShared.winners[2].studentId, 's3');
  assert.equal(resShared.winners[2].displayRank, 3); // standard competition ranking (1, 1, 3)
  assert.equal(resShared.winners[2].completedKhatms, 0); // 6,235 ayahs NEVER equals 1 Khatm!
  assert.equal(resShared.winners[2].eligibleForPrize, false); // requires min 1 completed Khatm
  assert.equal(resShared.winners[3].displayRank, 4);

  // Policy 2: khatm_only_shared -> s3 & s4 both have 0 Khatms, so they ALSO share rank #3!
  const khatmOnlyRules = await prizeAndRulesService.saveRulesConfig(
    comp.id,
    {
      tieBreakPolicy: 'khatm_only_shared',
      prizeEligibilityRule: 'Active students',
      requireMinCompletedKhatmsForPrize: 0,
      finalizationConditions: 'Review complete',
      allowSpecialRecognition: true,
    },
    adminActor,
  );
  const resKhatmOnly = calculateWinners({
    competition: comp,
    rules: khatmOnlyRules,
    prizes,
    tieResolutions: [],
    allStudents: [s1, s2, s3, s4],
    allRecords: records,
  });
  assert.equal(resKhatmOnly.tieGroups.length, 2);
  assert.equal(resKhatmOnly.winners[2].displayRank, 3);
  assert.equal(resKhatmOnly.winners[3].displayRank, 3);
});

test('admin-reviewed tie resolution, finalization snapshot, locked edits, authorized correction, and audit trail', async () => {
  memoryStore.clear();
  const comp = makeComp('comp-final');
  const s1 = makeStudent('s1', 'Amina');
  const s2 = makeStudent('s2', 'Bilal');
  const records: RecitationRecord[] = [
    makeRecord({ id: 'r1', studentId: 's1', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
    makeRecord({ id: 'r2', studentId: 's2', startPosition: 1, endPosition: 6236, totalAyahs: 6236 }),
  ];

  await prizeAndRulesService.saveRulesConfig(
    comp.id,
    {
      tieBreakPolicy: 'khatm_then_partial_admin_review',
      prizeEligibilityRule: 'Active students',
      requireMinCompletedKhatmsForPrize: 1,
      finalizationConditions: 'Admin must review ties',
      allowSpecialRecognition: true,
    },
    adminActor,
  );

  // Finalizing with unresolved tie under admin-review policy MUST fail
  await assert.rejects(
    prizeAndRulesService.finalizeResults({
      competition: comp,
      allStudents: [s1, s2],
      allRecords: records,
      actor: adminActor,
    }),
    /unresolved|require administrator review/i,
  );

  // Manual resolution without justification note MUST fail
  await assert.rejects(
    prizeAndRulesService.saveTieResolution(
      {
        competitionId: comp.id,
        tieKey: 'rank-1-k-1-p-0',
        orderedStudentIds: ['s2', 's1'],
        useSharedPosition: false,
        note: '   ',
      },
      adminActor,
    ),
    /justification note is required/i,
  );

  // Save valid admin-reviewed tie resolution
  await prizeAndRulesService.saveTieResolution(
    {
      competitionId: comp.id,
      tieKey: 'rank-1-k-1-p-0',
      orderedStudentIds: ['s2', 's1'],
      useSharedPosition: false,
      note: 'Reviewed completion timestamps by committee',
    },
    adminActor,
  );

  // Now finalization succeeds and preserves snapshot
  const finalized = await prizeAndRulesService.finalizeResults({
    competition: comp,
    allStudents: [s1, s2],
    allRecords: records,
    actor: adminActor,
  });
  assert.equal(finalized.publishedInAdmin, true);
  assert.equal(finalized.winners[0].studentId, 's2');
  assert.equal(finalized.winners[0].displayRank, 1);
  assert.equal(finalized.winners[1].studentId, 's1');
  assert.equal(finalized.winners[1].displayRank, 2);

  // Cannot add prize after finalization
  await assert.rejects(
    prizeAndRulesService.createPrize(
      {
        competitionId: comp.id,
        name: 'Late Prize',
        position: 3,
        winnerCategory: 'third_position',
        description: '',
        prizeType: 'gift',
      },
      adminActor,
    ),
    /finalized/i,
  );

  // Authorized correction requires reason
  await assert.rejects(
    prizeAndRulesService.correctFinalizedResults({
      competitionId: comp.id,
      reason: '   ',
      actor: adminActor,
    }),
    /reason is required/i,
  );

  const corrected = await prizeAndRulesService.correctFinalizedResults({
    competitionId: comp.id,
    reason: 'Committee verified spelling of award recipient',
    actor: adminActor,
  });
  assert.equal(corrected.correctionCount, 1);

  // Audit logs capture every action
  const logs = await prizeAndRulesService.listAuditLogs(comp.id);
  const actions = logs.map((l) => l.action);
  assert.ok(actions.includes('rules_updated'));
  assert.ok(actions.includes('tie_resolved'));
  assert.ok(actions.includes('results_finalized'));
  assert.ok(actions.includes('results_corrected'));
});

test('blocks unauthorized student actors from all prize, rules, tie, and finalization operations', async () => {
  memoryStore.clear();
  const comp = makeComp('comp-sec');

  await assert.rejects(
    prizeAndRulesService.createPrize(
      {
        competitionId: comp.id,
        name: 'Hack',
        position: 1,
        winnerCategory: 'overall_champion',
        description: '',
        prizeType: 'cash',
      },
      studentActor,
    ),
    /Unauthorized/i,
  );

  await assert.rejects(
    prizeAndRulesService.saveRulesConfig(
      comp.id,
      {
        tieBreakPolicy: 'khatm_only_shared',
        prizeEligibilityRule: '',
        finalizationConditions: '',
        allowSpecialRecognition: false,
      },
      studentActor,
    ),
    /Unauthorized/i,
  );

  await assert.rejects(
    prizeAndRulesService.finalizeResults({
      competition: comp,
      allStudents: [],
      allRecords: [],
      actor: studentActor,
    }),
    /Unauthorized/i,
  );
});
