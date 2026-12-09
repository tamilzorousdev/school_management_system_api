import { AuthUser } from '@app/common';
import { PERMISSIONS } from '../access/access.catalog';
import { MobileAccessService } from './mobile-access.service';
import { ParentPreviewController } from './parent-preview.controller';
import { ParentPreviewService } from './parent-preview.service';

describe('ParentPreviewController access', () => {
  const diary = jest.fn().mockResolvedValue({ items: [] });
  const threads = jest.fn().mockResolvedValue([]);
  const childSchool = jest.fn().mockResolvedValue(1);
  const controller = new ParentPreviewController(
    { diary, chatThreads: threads } as unknown as ParentPreviewService,
    { childSchool } as unknown as MobileAccessService,
  );
  const staff = (...permissions: string[]) => ({ id: 9, roles: ['ACCOUNTANT'], permissions }) as unknown as AuthUser;
  const query = {} as never;

  beforeEach(() => jest.clearAllMocks());

  it('refuses the diary to staff who can view students but not the diary', async () => {
    await expect(controller.diary(1, 5, query, staff(PERMISSIONS.STUDENTS_VIEW))).rejects.toMatchObject({
      status: 403,
    });
    expect(diary).not.toHaveBeenCalled();
  });

  it('shows the diary to staff with both permissions', async () => {
    await controller.diary(1, 5, query, staff(PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.DIARY_VIEW));
    expect(diary).toHaveBeenCalledWith(1, 5, query);
  });

  it('lets a parent see the diary of their own child', async () => {
    const parent = { id: 70, roles: ['PARENT'], permissions: [] } as unknown as AuthUser;
    await controller.diary(1, 5, query, parent);
    expect(childSchool).toHaveBeenCalledWith(70, 5);
    expect(diary).toHaveBeenCalled();
  });

  it('still opens the home card with students.view alone', async () => {
    const home = jest.fn().mockResolvedValue({});
    const withHome = new ParentPreviewController(
      { home } as unknown as ParentPreviewService,
      { childSchool } as unknown as MobileAccessService,
    );
    await withHome.home(1, 5, staff(PERMISSIONS.STUDENTS_VIEW));
    expect(home).toHaveBeenCalledWith(1, 5);
  });
});
