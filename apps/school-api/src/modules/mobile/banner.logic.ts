import { BannerDto, BannerSeverity, TeacherPendingWorkDto } from './dto/banner.dto';

export interface TeacherDayFacts {
  holiday: string | null;
  upcomingHoliday?: { name: string; date: string; daysUntil: number } | null;
  sunday: boolean;
  leaveType: string | null;
  checkedIn: boolean;
  reportingTime: string;
  now: string;
  proxies: { period_no: number; section: string; subject: string; start_time: string }[];
  combined: { period_no: number; from: string; group: string; section: string; start_time: string }[];
  unmarkedSections: { id: number; name: string }[];
  pendingLeaves: number;
  staffApprovals: number;
  homeworkToGrade?: number;
  marksPending?: number;
  unread: number;
}

const ORDER: Record<BannerSeverity, number> = { critical: 0, warning: 1, info: 2 };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function teacherBanners(facts: TeacherDayFacts): BannerDto[] {
  const banners: BannerDto[] = [];
  const offDay = facts.sunday || Boolean(facts.holiday);
  if (offDay) {
    banners.push({
      code: 'HOLIDAY_TODAY',
      severity: 'info',
      title: facts.holiday ? `Holiday: ${facts.holiday}` : 'No school today',
      message: facts.holiday ? 'There are no classes today.' : 'Sunday. There are no classes today.',
      action: { screen: 'holidays' },
    });
  } else if (facts.leaveType) {
    banners.push({
      code: 'ON_LEAVE_TODAY',
      severity: 'info',
      title: `You are on ${facts.leaveType.toLowerCase()} today`,
      message: 'Your periods are covered by a proxy or a combined class.',
      action: { screen: 'timetable' },
    });
  } else {
    if (facts.upcomingHoliday) {
      const daysText =
        facts.upcomingHoliday.daysUntil === 1 ? 'tomorrow' : `in ${facts.upcomingHoliday.daysUntil} days`;
      banners.push({
        code: 'UPCOMING_HOLIDAY',
        severity: 'info',
        title: `Upcoming Holiday: ${facts.upcomingHoliday.name}`,
        message: `${facts.upcomingHoliday.name} on ${facts.upcomingHoliday.date} (${daysText}). School will remain closed.`,
        action: { screen: 'holidays' },
      });
    }
    if (!facts.checkedIn) {
      const late = facts.now >= facts.reportingTime;
      banners.push({
        code: 'CHECK_IN_PENDING',
        severity: late ? 'warning' : 'info',
        title: late ? 'You have not checked in' : 'Check in when you reach school',
        message: late
          ? `Reporting time was ${facts.reportingTime}. Check in from inside the school.`
          : `Reporting time is ${facts.reportingTime}.`,
        action: { screen: 'check_in' },
      });
    }
    for (const section of facts.unmarkedSections) {
      banners.push({
        code: 'ATTENDANCE_NOT_MARKED',
        severity: 'warning',
        title: 'Attendance not marked',
        message: `${section.name} has no attendance for today yet.`,
        action: { screen: 'attendance', params: { section_id: section.id } },
      });
    }
    if (facts.proxies.length) {
      banners.push({
        code: 'PROXY_TODAY',
        severity: 'info',
        title: facts.proxies.length === 1 ? 'Proxy period today' : `${facts.proxies.length} proxy periods today`,
        message: facts.proxies
          .map((item) => `P${item.period_no} ${item.start_time} · ${item.section} ${item.subject}`)
          .join(', '),
        count: facts.proxies.length,
        action: { screen: 'timetable' },
      });
    }
    for (const item of facts.combined) {
      banners.push({
        code: 'COMBINED_CLASS_TODAY',
        severity: 'info',
        title: `${item.from} joins your class`,
        message: `In P${item.period_no} (${item.start_time}), ${item.group} of ${item.from} sit with ${item.section}.`,
        action: { screen: 'timetable' },
      });
    }
  }
  if (facts.pendingLeaves) {
    banners.push({
      code: 'LEAVE_REQUESTS_PENDING',
      severity: 'info',
      title: 'Leave requests to review',
      message: `${plural(facts.pendingLeaves, 'request', 'requests')} from parents waiting for you.`,
      count: facts.pendingLeaves,
      action: { screen: 'student_leaves' },
    });
  }
  if (facts.staffApprovals) {
    banners.push({
      code: 'STAFF_LEAVE_APPROVALS',
      severity: 'info',
      title: 'Staff leave to approve',
      message: `${plural(facts.staffApprovals, 'staff leave request', 'staff leave requests')} waiting for your decision.`,
      count: facts.staffApprovals,
      action: { screen: 'staff_leave_approvals' },
    });
  }
  const homeworkToGrade = facts.homeworkToGrade ?? 0;
  if (homeworkToGrade > 0) {
    banners.push({
      code: 'HOMEWORK_TO_GRADE',
      severity: 'info',
      title: 'Homework to grade',
      message: `${plural(homeworkToGrade, 'submission', 'submissions')} waiting for your review.`,
      count: homeworkToGrade,
      action: { screen: 'diary' },
    });
  }
  const marksPending = facts.marksPending ?? 0;
  if (marksPending > 0) {
    banners.push({
      code: 'MARKS_PENDING',
      severity: 'info',
      title: 'Marks pending',
      message: `${plural(marksPending, 'subject sheet', 'subject sheets')} still need marks.`,
      count: marksPending,
      action: { screen: 'exams' },
    });
  }
  if (facts.unread) {
    banners.push({
      code: 'UNREAD_ALERTS',
      severity: 'info',
      title: 'Unread notifications',
      message: `You have ${plural(facts.unread, 'unread notification', 'unread notifications')}.`,
      count: facts.unread,
      action: { screen: 'notifications' },
    });
  }
  return banners.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}

export function teacherPendingWork(facts: TeacherDayFacts): TeacherPendingWorkDto {
  const offDay = facts.sunday || Boolean(facts.holiday);
  return {
    attendance_unmarked: offDay || Boolean(facts.leaveType) ? 0 : facts.unmarkedSections.length,
    homework_to_grade: facts.homeworkToGrade ?? 0,
    approvals: facts.pendingLeaves + facts.staffApprovals,
    marks_pending: facts.marksPending ?? 0,
  };
}

export interface SchoolBannerSource {
  title: string;
  message: string | null;
  link_url: string | null;
  image: { url: string; thumbnail_url: string | null } | null;
}

export function schoolBanners(rows: SchoolBannerSource[]): BannerDto[] {
  return rows.map((row) => ({
    code: 'SCHOOL_BANNER',
    severity: 'info',
    title: row.title,
    message: row.message ?? '',
    action: row.link_url ? { screen: 'link', params: { url: row.link_url } } : { screen: 'home' },
    image_url: row.image?.url ?? null,
    thumbnail_url: row.image?.thumbnail_url ?? null,
  }));
}

export interface ParentDayFacts {
  holiday: string | null;
  upcomingHoliday?: { name: string; date: string; daysUntil: number } | null;
  sunday: boolean;
  unread?: number;
}

export function parentBanners(facts: ParentDayFacts, rows: SchoolBannerSource[]): BannerDto[] {
  const banners: BannerDto[] = [];
  if (facts.holiday || facts.sunday) {
    banners.push({
      code: 'HOLIDAY_TODAY',
      severity: 'info',
      title: facts.holiday ? `Holiday: ${facts.holiday}` : 'No school today',
      message: facts.holiday ? 'There are no classes today.' : 'Sunday. There are no classes today.',
      action: { screen: 'holidays' },
    });
  } else if (facts.upcomingHoliday) {
    const daysText = facts.upcomingHoliday.daysUntil === 1 ? 'tomorrow' : `in ${facts.upcomingHoliday.daysUntil} days`;
    banners.push({
      code: 'UPCOMING_HOLIDAY',
      severity: 'info',
      title: `Upcoming Holiday: ${facts.upcomingHoliday.name}`,
      message: `${facts.upcomingHoliday.name} on ${facts.upcomingHoliday.date} (${daysText}). School will remain closed.`,
      action: { screen: 'holidays' },
    });
  }
  if (facts.unread) {
    banners.push({
      code: 'UNREAD_ALERTS',
      severity: 'info',
      title: 'Unread notifications',
      message: `You have ${plural(facts.unread, 'unread notification', 'unread notifications')}.`,
      count: facts.unread,
      action: { screen: 'notifications' },
    });
  }
  return [...banners, ...schoolBanners(rows)];
}

export interface OfficeDayFacts {
  holiday: string | null;
  upcomingHoliday?: { name: string; date: string; daysUntil: number } | null;
  sunday: boolean;
  leaveType: string | null;
  checkedIn: boolean;
  reportingTime: string;
  now: string;
  unread: number;
}

export function officeBanners(facts: OfficeDayFacts, rows: SchoolBannerSource[]): BannerDto[] {
  return [
    ...teacherBanners({
      ...facts,
      proxies: [],
      combined: [],
      unmarkedSections: [],
      pendingLeaves: 0,
      staffApprovals: 0,
      homeworkToGrade: 0,
      marksPending: 0,
    }),
    ...schoolBanners(rows),
  ];
}
