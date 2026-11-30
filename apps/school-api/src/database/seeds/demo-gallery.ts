import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import sharp from 'sharp';
import { EntityManager, IsNull } from 'typeorm';
import {
  GalleryAlbum,
  GalleryAuditLog,
  GalleryCategory,
  GalleryCleanupJob,
  GalleryMedia,
  GalleryRetentionHold,
  GallerySettings,
} from '../../modules/gallery/entities/gallery.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { AcademicYear } from '../../modules/setup/entities/academic-year.entity';
import { SchoolClass } from '../../modules/setup/entities/school-class.entity';
import { Section } from '../../modules/setup/entities/section.entity';
import { User } from '../../modules/users/entities/user.entity';

const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function generateDemoImage(title: string, subtitle: string, bg: string, accent: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="${accent}"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="800" fill="url(#g)"/>
    <circle cx="980" cy="180" r="140" fill="rgba(255,255,255,0.12)"/>
    <circle cx="220" cy="640" r="190" fill="rgba(255,255,255,0.08)"/>
    <text x="80" y="380" font-family="sans-serif" font-size="56" font-weight="700" fill="#ffffff">${escXml(title)}</text>
    <text x="80" y="445" font-family="sans-serif" font-size="30" fill="rgba(255,255,255,0.88)">${escXml(subtitle)}</text>
  </svg>`;

  const full = await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
  const thumb = await sharp(full).resize(480, 320, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
  const hash = createHash('sha256').update(full).digest('hex');
  return { full, thumb, hash };
}

async function putLocalFile(key: string, content: Buffer) {
  const root = resolve(process.env.STORAGE_LOCAL_DIR ?? 'uploads');
  const filePath = resolve(root, key);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
}

export async function seedDemoGallery(manager: EntityManager, school: School): Promise<void> {
  const year = await manager.findOne(AcademicYear, {
    where: { school_id: school.id, is_current: true, deleted_at: IsNull() },
  });
  if (!year) {
    console.warn('No current academic year found for demo school; skipping gallery seed.');
    return;
  }

  const admin = await manager.findOne(User, {
    where: { school_id: school.id, deleted_at: IsNull() },
    order: { id: 'ASC' },
  });
  const actorId = admin?.id ?? 1;

  const existingSettings = await manager.findOneBy(GallerySettings, { school_id: school.id });
  if (!existingSettings) {
    await manager.save(
      manager.create(GallerySettings, {
        school_id: school.id,
        is_enabled: true,
        app_gallery_enabled: true,
        class_gallery_enabled: true,
        section_gallery_enabled: true,
        videos_enabled: true,
        downloads_enabled: true,
        sharing_enabled: true,
        slideshow_enabled: true,
        updated_by: actorId,
      }),
    );
  }

  const categoryDefs = [
    { key: 'annual_day', name: 'Annual Day', sort_order: 1 },
    { key: 'sports', name: 'Sports & Athletics', sort_order: 2 },
    { key: 'science', name: 'Science & Exhibitions', sort_order: 3 },
    { key: 'classroom', name: 'Classroom Activities', sort_order: 4 },
    { key: 'field_trip', name: 'Field Trips', sort_order: 5 },
  ];

  const categories = new Map<string, GalleryCategory>();
  for (const def of categoryDefs) {
    let cat = await manager.findOne(GalleryCategory, {
      where: { school_id: school.id, name: def.name, deleted_at: IsNull() },
    });
    if (!cat) {
      cat = await manager.save(
        manager.create(GalleryCategory, {
          school_id: school.id,
          key: def.key,
          name: def.name,
          sort_order: def.sort_order,
          is_active: true,
          created_by: actorId,
        }),
      );
    }
    categories.set(def.key, cat);
  }

  const classes = await manager.find(SchoolClass, {
    where: { school_id: school.id, deleted_at: IsNull() },
    order: { id: 'ASC' },
    take: 2,
  });
  const firstClass = classes[0] ?? null;
  const firstSection = firstClass
    ? await manager.findOne(Section, {
        where: { school_id: school.id, class_id: firstClass.id, deleted_at: IsNull() },
        order: { id: 'ASC' },
      })
    : null;

  const albumDefs = [
    {
      title: 'Annual Day Celebrations 2026',
      description: 'Stage performances, prize distribution, and cultural showcase in the school auditorium.',
      scope: 'school' as const,
      class_id: null,
      section_id: null,
      categoryKey: 'annual_day',
      event_date: '2026-11-14',
      tags: ['annual-day', 'cultural', 'auditorium'],
      is_featured: true,
      status: 'published' as const,
      photos: [
        { title: 'Classical Dance Opening', bg: '#127D48', accent: '#0B4F2D' },
        { title: 'Academic Excellence Awards', bg: '#1E40AF', accent: '#1D4ED8' },
        { title: 'School Choir Finale', bg: '#7C2D12', accent: '#C2410C' },
      ],
    },
    {
      title: 'Inter-House Sports Meet',
      description: 'Track events, relay races, and march past on the main ground.',
      scope: 'school' as const,
      class_id: null,
      section_id: null,
      categoryKey: 'sports',
      event_date: '2026-11-08',
      tags: ['sports', 'athletics', 'houses'],
      is_featured: true,
      status: 'published' as const,
      photos: [
        { title: '100m Sprint Finals', bg: '#0F766E', accent: '#115E59' },
        { title: 'House March Past', bg: '#B45309', accent: '#92400E' },
        { title: 'Championship Trophy', bg: '#047857', accent: '#065F46' },
      ],
    },
    {
      title: 'Science & Robotics Expo',
      description: 'Working models, solar experiments, and robotics demos presented by students.',
      scope: firstClass ? ('class' as const) : ('school' as const),
      class_id: firstClass?.id ?? null,
      section_id: null,
      categoryKey: 'science',
      event_date: '2026-11-20',
      tags: ['science', 'stem', 'robotics'],
      is_featured: false,
      status: 'published' as const,
      photos: [
        { title: 'Solar Smart City Model', bg: '#3730A3', accent: '#4F46E5' },
        { title: 'Line Follower Robot', bg: '#0369A1', accent: '#0284C7' },
      ],
    },
    {
      title: 'Art & Origami Workshop',
      description: 'Hands-on paper craft and watercolor painting session in class.',
      scope: firstSection ? ('section' as const) : ('school' as const),
      class_id: firstSection?.class_id ?? null,
      section_id: firstSection?.id ?? null,
      categoryKey: 'classroom',
      event_date: '2026-11-24',
      tags: ['art', 'workshop', 'classroom'],
      is_featured: false,
      status: 'published' as const,
      photos: [
        { title: 'Origami Cranes Display', bg: '#9D174D', accent: '#BE185D' },
        { title: 'Watercolor Landscapes', bg: '#6D28D9', accent: '#7C3AED' },
      ],
    },
    {
      title: 'Botanical Garden Field Trip',
      description: 'Nature walk and plant taxonomy notes (draft album awaiting review).',
      scope: 'school' as const,
      class_id: null,
      section_id: null,
      categoryKey: 'field_trip',
      event_date: '2026-11-27',
      tags: ['field-trip', 'nature'],
      is_featured: false,
      status: 'draft' as const,
      photos: [{ title: 'Herbarium Walk', bg: '#166534', accent: '#15803D' }],
    },
  ];

  let firstPublishedAlbum: GalleryAlbum | null = null;

  for (const def of albumDefs) {
    let album = await manager.findOne(GalleryAlbum, {
      where: {
        school_id: school.id,
        academic_year_id: year.id,
        title: def.title,
        deleted_at: IsNull(),
      },
    });

    if (!album) {
      album = await manager.save(
        manager.create(GalleryAlbum, {
          school_id: school.id,
          academic_year_id: year.id,
          scope: def.scope,
          class_id: def.class_id,
          section_id: def.section_id,
          category_id: categories.get(def.categoryKey)?.id ?? null,
          title: def.title,
          description: def.description,
          event_date: def.event_date,
          tags: def.tags,
          visibility: 'everyone',
          status: def.status,
          is_featured: def.is_featured,
          allow_download: true,
          published_at: def.status === 'published' ? new Date() : null,
          created_by: actorId,
          updated_by: actorId,
        }),
      );
    }

    if (album.status === 'published' && !firstPublishedAlbum) {
      firstPublishedAlbum = album;
    }

    const existingMediaCount = await manager.count(GalleryMedia, {
      where: { school_id: school.id, album_id: album.id, deleted_at: IsNull() },
    });

    if (existingMediaCount === 0) {
      let coverId: number | null = null;
      for (const [idx, photo] of def.photos.entries()) {
        const { full, thumb, hash } = await generateDemoImage(
          photo.title,
          def.title,
          photo.bg,
          photo.accent,
        );
        const slug = `${album.id}-${idx + 1}`;
        const storageKey = `gallery/${school.id}/${album.id}/photo-${slug}.jpg`;
        const thumbKey = `gallery/${school.id}/${album.id}/thumb-${slug}.jpg`;
        await putLocalFile(storageKey, full);
        await putLocalFile(thumbKey, thumb);

        const media = await manager.save(
          manager.create(GalleryMedia, {
            school_id: school.id,
            album_id: album.id,
            media_type: 'image',
            title: photo.title,
            description: `${photo.title} — ${def.title}`,
            original_name: `${photo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`,
            storage_key: storageKey,
            thumbnail_key: thumbKey,
            mime_type: 'image/jpeg',
            size_bytes: full.length,
            thumbnail_bytes: thumb.length,
            width: 1200,
            height: 800,
            content_hash: hash,
            sort_order: idx + 1,
            status: 'active',
            retention_source: 'default',
            created_by: actorId,
          }),
        );
        if (idx === 0) coverId = media.id;
      }

      if (coverId && !album.cover_media_id) {
        album.cover_media_id = coverId;
        await manager.save(album);
      }
    }
  }

  if (firstPublishedAlbum) {
    const existingHold = await manager.findOneBy(GalleryRetentionHold, {
      school_id: school.id,
      album_id: firstPublishedAlbum.id,
      released_at: IsNull(),
    });
    if (!existingHold) {
      await manager.save(
        manager.create(GalleryRetentionHold, {
          school_id: school.id,
          album_id: firstPublishedAlbum.id,
          media_id: null,
          reason: 'Keep Annual Day 2026 photos for yearbook & accreditation archive',
          keep_until: '2027-06-30',
          applied_by: actorId,
          applied_at: new Date(),
        }),
      );
    }
  }

  console.log(`Seeded gallery demo data for ${school.name} (${albumDefs.length} albums).`);

  // Trash: 2 deleted photos in the first published album + 1 deleted album
  const purgeDate = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
  if (firstPublishedAlbum) {
    const trashedMediaCount = await manager.count(GalleryMedia, {
      where: { school_id: school.id, status: 'pending_deletion' },
      withDeleted: true,
    });
    if (trashedMediaCount === 0) {
      const trashPhotos = [
        { title: 'Stage Lighting Test Shot', bg: '#475569', accent: '#334155' },
        { title: 'Duplicate Rehearsal Photo', bg: '#64748B', accent: '#475569' },
      ];
      for (const [idx, photo] of trashPhotos.entries()) {
        const { full, thumb, hash } = await generateDemoImage(
          photo.title,
          firstPublishedAlbum.title,
          photo.bg,
          photo.accent,
        );
        const slug = `trash-${firstPublishedAlbum.id}-${idx + 1}`;
        const storageKey = `gallery/${school.id}/${firstPublishedAlbum.id}/photo-${slug}.jpg`;
        const thumbKey = `gallery/${school.id}/${firstPublishedAlbum.id}/thumb-${slug}.jpg`;
        await putLocalFile(storageKey, full);
        await putLocalFile(thumbKey, thumb);

        await manager.save(
          manager.create(GalleryMedia, {
            school_id: school.id,
            album_id: firstPublishedAlbum.id,
            media_type: 'image',
            title: photo.title,
            original_name: `${photo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`,
            storage_key: storageKey,
            thumbnail_key: thumbKey,
            mime_type: 'image/jpeg',
            size_bytes: full.length,
            thumbnail_bytes: thumb.length,
            width: 1200,
            height: 800,
            content_hash: hash,
            sort_order: 90 + idx,
            status: 'pending_deletion',
            retention_source: 'default',
            deleted_at: new Date(),
            deleted_reason: 'manual',
            deleted_by: actorId,
            purge_after: purgeDate,
            created_by: actorId,
          }),
        );
      }
    }
  }

  // Trash: 1 deleted album
  const deletedAlbumTitle = 'Orientation Day 2025 (Archived)';
  const existingDeletedAlbum = await manager.findOne(GalleryAlbum, {
    where: { school_id: school.id, academic_year_id: year.id, title: deletedAlbumTitle },
    withDeleted: true,
  });
  if (!existingDeletedAlbum) {
    const trashedAlbum = await manager.save(
      manager.create(GalleryAlbum, {
        school_id: school.id,
        academic_year_id: year.id,
        scope: 'school',
        category_id: categories.get('annual_day')?.id ?? null,
        title: deletedAlbumTitle,
        description: 'Previous year orientation photos moved to Trash.',
        event_date: '2025-06-12',
        tags: ['orientation', '2025'],
        visibility: 'everyone',
        status: 'archived',
        deleted_at: new Date(),
        deleted_reason: 'manual',
        deleted_by: actorId,
        purge_after: purgeDate,
        created_by: actorId,
        updated_by: actorId,
      }),
    );

    const { full, thumb, hash } = await generateDemoImage(
      'Welcome Assembly 2025',
      deletedAlbumTitle,
      '#475569',
      '#1E293B',
    );
    const storageKey = `gallery/${school.id}/${trashedAlbum.id}/photo-trash-album-1.jpg`;
    const thumbKey = `gallery/${school.id}/${trashedAlbum.id}/thumb-trash-album-1.jpg`;
    await putLocalFile(storageKey, full);
    await putLocalFile(thumbKey, thumb);

    const media = await manager.save(
      manager.create(GalleryMedia, {
        school_id: school.id,
        album_id: trashedAlbum.id,
        media_type: 'image',
        title: 'Welcome Assembly 2025',
        original_name: 'welcome-assembly-2025.jpg',
        storage_key: storageKey,
        thumbnail_key: thumbKey,
        mime_type: 'image/jpeg',
        size_bytes: full.length,
        thumbnail_bytes: thumb.length,
        width: 1200,
        height: 800,
        content_hash: hash,
        sort_order: 1,
        status: 'pending_deletion',
        retention_source: 'default',
        deleted_at: new Date(),
        deleted_reason: 'album_deleted',
        deleted_by: actorId,
        purge_after: purgeDate,
        created_by: actorId,
      }),
    );
    trashedAlbum.cover_media_id = media.id;
    await manager.save(trashedAlbum);
  }

  // Cleanup: 1 sample completed cleanup run
  const existingJobs = await manager.count(GalleryCleanupJob, { where: { school_id: school.id } });
  if (existingJobs === 0) {
    const started = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await manager.save(
      manager.create(GalleryCleanupJob, {
        school_id: school.id,
        trigger: 'schedule',
        status: 'completed',
        started_at: started,
        finished_at: new Date(started.getTime() + 1400),
        duration_ms: 1400,
        scanned: 14,
        marked: 0,
        unmarked: 0,
        trashed: 2,
        purged: 0,
        failed: 0,
        held: 1,
        albums_trashed: 1,
        albums_purged: 0,
        bytes_reclaimed: '0',
        triggered_by: actorId,
      }),
    );
  }

  // Audit log: sample entries
  const existingAudit = await manager.count(GalleryAuditLog, { where: { school_id: school.id } });
  if (existingAudit === 0) {
    const actorName = admin?.name ?? 'School Admin';
    await manager.save([
      manager.create(GalleryAuditLog, {
        school_id: school.id,
        user_id: actorId,
        user_name: actorName,
        user_role: 'ADMIN',
        action: 'album_created',
        album_id: firstPublishedAlbum?.id ?? null,
        result: 'success',
        details: { title: firstPublishedAlbum?.title ?? 'Annual Day Celebrations 2026' },
      }),
      manager.create(GalleryAuditLog, {
        school_id: school.id,
        user_id: actorId,
        user_name: actorName,
        user_role: 'ADMIN',
        action: 'hold_applied',
        album_id: firstPublishedAlbum?.id ?? null,
        result: 'success',
        details: { reason: 'Yearbook & accreditation archive' },
      }),
      manager.create(GalleryAuditLog, {
        school_id: school.id,
        user_id: actorId,
        user_name: actorName,
        user_role: 'ADMIN',
        action: 'media_trashed',
        album_id: firstPublishedAlbum?.id ?? null,
        result: 'success',
        details: { count: 2, reason: 'manual' },
      }),
    ]);
  }
}
