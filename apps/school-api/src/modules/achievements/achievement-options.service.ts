import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { AppException } from '@app/common';
import {
  AchievementCategoryDto,
  AchievementEventScopeDto,
  AchievementLevelDto,
  AchievementLevelInputDto,
  AchievementOptionInputDto,
  AchievementOptionQueryDto,
  AchievementResultDto,
  AchievementResultInputDto,
} from './dto/achievement-options.dto';
import { AchievementCategoryOption } from './entities/achievement-category.entity';
import { AchievementEventScopeOption } from './entities/achievement-event-scope.entity';
import { AchievementLevelOption } from './entities/achievement-level.entity';
import { AchievementResultOption } from './entities/achievement-result.entity';

@Injectable()
export class AchievementOptionsService {
  constructor(
    @InjectRepository(AchievementCategoryOption)
    private readonly categories: Repository<AchievementCategoryOption>,
    @InjectRepository(AchievementEventScopeOption)
    private readonly eventScopes: Repository<AchievementEventScopeOption>,
    @InjectRepository(AchievementLevelOption)
    private readonly levels: Repository<AchievementLevelOption>,
    @InjectRepository(AchievementResultOption)
    private readonly results: Repository<AchievementResultOption>,
  ) {}

  async listCategories(query: AchievementOptionQueryDto): Promise<AchievementCategoryDto[]> {
    const rows = await this.categories.find({
      where: query.search ? { name: ILike(`%${query.search}%`) } : {},
      order: { name: 'ASC' },
      take: 20,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      is_sports: row.is_sports,
      is_academic: row.is_academic,
    }));
  }

  async createCategory(dto: AchievementOptionInputDto): Promise<AchievementCategoryDto> {
    const existing = await this.categories.findOne({ where: { name: ILike(dto.name) } });
    if (existing)
      throw AppException.badRequest('A category with this name already exists', 'ACHIEVEMENT_CATEGORY_EXISTS');
    const saved = await this.categories.save(
      this.categories.create({ name: dto.name, description: dto.description ?? null }),
    );
    return { id: saved.id, name: saved.name, description: saved.description, is_sports: false, is_academic: false };
  }

  async listEventScopes(query: AchievementOptionQueryDto): Promise<AchievementEventScopeDto[]> {
    const rows = await this.eventScopes.find({
      where: query.search ? { name: ILike(`%${query.search}%`) } : {},
      order: { name: 'ASC' },
      take: 20,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      is_outside_school: row.is_outside_school,
    }));
  }

  async createEventScope(dto: AchievementOptionInputDto): Promise<AchievementEventScopeDto> {
    const existing = await this.eventScopes.findOne({ where: { name: ILike(dto.name) } });
    if (existing) throw AppException.badRequest('An event with this name already exists', 'ACHIEVEMENT_EVENT_EXISTS');
    const saved = await this.eventScopes.save(
      this.eventScopes.create({ name: dto.name, description: dto.description ?? null }),
    );
    return { id: saved.id, name: saved.name, description: saved.description, is_outside_school: false };
  }

  async listLevels(query: AchievementOptionQueryDto): Promise<AchievementLevelDto[]> {
    const rows = await this.levels.find({
      where: query.search ? { name: ILike(`%${query.search}%`) } : {},
      order: { sort_order: 'ASC' },
      take: 20,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      points_value: row.points_value,
      sort_order: row.sort_order,
    }));
  }

  async createLevel(dto: AchievementLevelInputDto): Promise<AchievementLevelDto> {
    const existing = await this.levels.findOne({ where: { name: ILike(dto.name) } });
    if (existing) throw AppException.badRequest('A level with this name already exists', 'ACHIEVEMENT_LEVEL_EXISTS');
    const saved = await this.levels.save(
      this.levels.create({ name: dto.name, points_value: dto.points_value, sort_order: dto.sort_order }),
    );
    return { id: saved.id, name: saved.name, points_value: saved.points_value, sort_order: saved.sort_order };
  }

  async listResults(query: AchievementOptionQueryDto): Promise<AchievementResultDto[]> {
    const rows = await this.results.find({
      where: query.search ? { name: ILike(`%${query.search}%`) } : {},
      order: { name: 'ASC' },
      take: 20,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      points_value: row.points_value,
      is_podium: row.is_podium,
      is_win: row.is_win,
    }));
  }

  async createResult(dto: AchievementResultInputDto): Promise<AchievementResultDto> {
    const existing = await this.results.findOne({ where: { name: ILike(dto.name) } });
    if (existing) throw AppException.badRequest('A result with this name already exists', 'ACHIEVEMENT_RESULT_EXISTS');
    const saved = await this.results.save(
      this.results.create({ name: dto.name, points_value: dto.points_value, is_podium: false, is_win: false }),
    );
    return { id: saved.id, name: saved.name, points_value: saved.points_value, is_podium: false, is_win: false };
  }
}
