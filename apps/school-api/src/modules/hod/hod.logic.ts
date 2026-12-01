export const STUDENT_FIGURES_LIMIT = 10;

export interface BoardStaffRow {
  user_id: number;
  name: string;
  designation: string;
  status: string;
}

/// `teachingUserIds` decides "who teaches" (resolved from the role catalog,
/// since `designation` is a free-text job title, not a role code); this just
/// filters that set down to today's absent or not-checked-in ones.
export function absentTeachingStaff(
  staff: BoardStaffRow[],
  teachingUserIds: Set<number>,
): { user_id: number; name: string; designation: string }[] {
  return staff
    .filter((row) => teachingUserIds.has(row.user_id) && (row.status === 'absent' || row.status === 'not_checked_in'))
    .map((row) => ({ user_id: row.user_id, name: row.name, designation: row.designation }));
}

export interface ScoredStudent {
  student_id: number;
  percent: number;
}

export function rankStudentIds(
  scores: ScoredStudent[],
  schoolAverage: number | null,
  limit = STUDENT_FIGURES_LIMIT,
): { below_average: ScoredStudent[]; top_performers: ScoredStudent[] } {
  const sorted = [...scores].sort((a, b) => a.percent - b.percent);
  const belowAverage = schoolAverage === null ? [] : sorted.filter((score) => score.percent < schoolAverage);
  return {
    below_average: belowAverage.slice(0, limit),
    top_performers: [...sorted].reverse().slice(0, limit),
  };
}
