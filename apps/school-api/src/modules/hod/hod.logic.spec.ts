import { absentTeachingStaff, rankStudentIds } from './hod.logic';

describe('absentTeachingStaff', () => {
  it('keeps only absent or not-checked-in staff who hold a teaching role', () => {
    const staff = [
      { user_id: 1, name: 'Priya', designation: 'PG Assistant', status: 'absent' },
      { user_id: 2, name: 'Arun', designation: 'BT Assistant', status: 'present' },
      { user_id: 3, name: 'Kumar', designation: 'BT Assistant', status: 'not_checked_in' },
      { user_id: 4, name: 'Ravi', designation: 'Librarian', status: 'absent' },
      { user_id: 5, name: 'Meena', designation: 'PG Assistant', status: 'on_leave' },
    ];
    const teachingUserIds = new Set([1, 2, 3, 5]);
    expect(absentTeachingStaff(staff, teachingUserIds)).toEqual([
      { user_id: 1, name: 'Priya', designation: 'PG Assistant' },
      { user_id: 3, name: 'Kumar', designation: 'BT Assistant' },
    ]);
  });

  it('is empty when nobody teaching is missing', () => {
    const staff = [{ user_id: 1, name: 'Priya', designation: 'PG Assistant', status: 'present' }];
    expect(absentTeachingStaff(staff, new Set([1]))).toEqual([]);
  });

  it('is empty when the absent staff do not hold a teaching role', () => {
    const staff = [{ user_id: 4, name: 'Ravi', designation: 'Librarian', status: 'absent' }];
    expect(absentTeachingStaff(staff, new Set([1, 2, 3]))).toEqual([]);
  });
});

describe('rankStudentIds', () => {
  const scores = [
    { student_id: 1, percent: 90 },
    { student_id: 2, percent: 40 },
    { student_id: 3, percent: 60 },
    { student_id: 4, percent: 30 },
  ];

  it('splits below and above the school average', () => {
    const result = rankStudentIds(scores, 55);
    expect(result.below_average.map((s) => s.student_id)).toEqual([4, 2]);
    expect(result.top_performers.map((s) => s.student_id)).toEqual([1, 3, 2, 4]);
  });

  it('has no below-average list when the average is unknown', () => {
    const result = rankStudentIds(scores, null);
    expect(result.below_average).toEqual([]);
  });

  it('caps each list at the limit', () => {
    const many = Array.from({ length: 15 }, (_, i) => ({ student_id: i, percent: i }));
    const result = rankStudentIds(many, 7, 10);
    expect(result.below_average).toHaveLength(7);
    expect(result.top_performers).toHaveLength(10);
  });
});
