import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { AppException } from '@app/common';
import { HealthIssueDto, HealthIssueInputDto, HealthIssueQueryDto } from './dto/records.dto';
import { HealthIssue } from './entities/health-issue.entity';
import { StudentHealthIssue } from './entities/student-health-issue.entity';

@Injectable()
export class HealthIssuesService {
  constructor(
    @InjectRepository(HealthIssue)
    private readonly healthIssues: Repository<HealthIssue>,
    @InjectRepository(StudentHealthIssue)
    private readonly links: Repository<StudentHealthIssue>,
  ) {}

  async list(query: HealthIssueQueryDto): Promise<HealthIssueDto[]> {
    const rows = await this.healthIssues.find({
      where: query.search ? { name: ILike(`%${query.search}%`) } : {},
      order: { name: 'ASC' },
      take: 20,
    });
    return rows.map((row) => this.present(row));
  }

  async create(dto: HealthIssueInputDto): Promise<HealthIssueDto> {
    const existing = await this.healthIssues.findOne({ where: { name: ILike(dto.name) } });
    if (existing) throw AppException.badRequest('A health issue with this name already exists', 'HEALTH_ISSUE_EXISTS');
    const saved = await this.healthIssues.save(
      this.healthIssues.create({ name: dto.name, description: dto.description ?? null }),
    );
    return this.present(saved);
  }

  async update(id: number, dto: HealthIssueInputDto): Promise<HealthIssueDto> {
    const row = await this.healthIssues.findOneBy({ id });
    if (!row) throw AppException.notFound('Health issue not found', 'HEALTH_ISSUE_NOT_FOUND');
    const existing = await this.healthIssues.findOne({ where: { name: ILike(dto.name) } });
    if (existing && existing.id !== id) {
      throw AppException.badRequest('A health issue with this name already exists', 'HEALTH_ISSUE_EXISTS');
    }
    row.name = dto.name;
    row.description = dto.description ?? null;
    await this.healthIssues.save(row);
    return this.present(row);
  }

  async remove(id: number): Promise<void> {
    const row = await this.healthIssues.findOneBy({ id });
    if (!row) throw AppException.notFound('Health issue not found', 'HEALTH_ISSUE_NOT_FOUND');
    const inUse = await this.links.countBy({ health_issue_id: id });
    if (inUse > 0) {
      throw AppException.badRequest(
        'This health issue is mapped to one or more students and cannot be deleted',
        'HEALTH_ISSUE_IN_USE',
      );
    }
    await this.healthIssues.softDelete(id);
  }

  private present(row: HealthIssue): HealthIssueDto {
    return { id: row.id, name: row.name, description: row.description };
  }
}
