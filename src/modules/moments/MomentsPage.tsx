import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, Film, Heart, MapPin, Plus, Star, Trash2, Users } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import {
  Button,
  Card,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
  TimeInput,
} from '@/components/ui';
import { MediaCapture } from '@/components/MediaCapture';
import { MediaGallery } from '@/components/MediaGallery';
import {
  createRecord,
  listActiveRecords,
  softDeleteRecord,
  updateRecord,
} from '@/db/repository';
import type { MediaAssetRecord, MemoryRecord } from '@/types/records';
import { formatDisplayDate, generateId, getMonthKey, todayIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

type MomentsTab = 'feed' | 'chapters' | 'diary' | 'favourites';

export function MomentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const rawTab = searchParams.get('tab');
  const activeTab: MomentsTab =
    rawTab === 'chapters' || rawTab === 'diary' || rawTab === 'favourites' ? rawTab : 'feed';

  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryRecord | null>(null);
  const [draftId, setDraftId] = useState<string>(() => generateId());
  const [date, setDate] = useState(todayIsoDate());
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [peopleText, setPeopleText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [favourite, setFavourite] = useState(false);
  const [isDiaryClip, setIsDiaryClip] = useState(false);
  const [mediaIds, setMediaIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [detailMemory, setDetailMemory] = useState<MemoryRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemoryRecord | null>(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listActiveRecords<MemoryRecord>('memories');
      rows.sort((a, b) => `${b.date}T${b.time ?? '00:00'}`.localeCompare(`${a.date}T${a.time ?? '00:00'}`));
      setMemories(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(memories.map((m) => String(m.year)))).sort((a, b) =>
      b.localeCompare(a)
    );
    return [{ value: 'all', label: 'All Years' }, ...years.map((y) => ({ value: y, label: y }))];
  }, [memories]);

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (selectedYear !== 'all' && String(m.year) !== selectedYear) return false;
      if (activeTab === 'favourites' && !m.favourite) return false;
      if (activeTab === 'diary' && !m.isDiaryClip) return false;
      return true;
    });
  }, [memories, selectedYear, activeTab]);

  const chapters = useMemo(() => {
    const map = new Map<string, MemoryRecord[]>();
    for (const mem of filteredMemories) {
      const key = getMonthKey(mem.date);
      const list = map.get(key) ?? [];
      list.push(mem);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filteredMemories]);

  const openNewEditor = (diaryPreset = false) => {
    setEditingMemory(null);
    setDraftId(generateId());
    setDate(todayIsoDate());
    setTime(new Date().toTimeString().slice(0, 5));
    setTitle('');
    setCaption('');
    setLocation('');
    setPeopleText('');
    setTagsText('');
    setFavourite(false);
    setIsDiaryClip(diaryPreset);
    setMediaIds([]);
    setEditorOpen(true);
  };

  const openEditEditor = (memory: MemoryRecord) => {
    setEditingMemory(memory);
    setDraftId(memory.id);
    setDate(memory.date);
    setTime(memory.time ?? '');
    setTitle(memory.title ?? '');
    setCaption(memory.caption ?? '');
    setLocation(memory.location ?? '');
    setPeopleText(memory.people.join(', '));
    setTagsText(memory.tags.join(', '));
    setFavourite(memory.favourite);
    setIsDiaryClip(memory.isDiaryClip);
    setMediaIds(memory.mediaIds);
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setSaving(true);
    try {
      const people = peopleText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const tags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingMemory) {
        await updateRecord<MemoryRecord>('memories', editingMemory.id, {
          date,
          time: time || undefined,
          title: title.trim() || undefined,
          caption: caption.trim() || undefined,
          location: location.trim() || undefined,
          people,
          tags,
          favourite,
          isDiaryClip,
          mediaIds,
        });
        showToast({ title: 'Moment updated', tone: 'success' });
      } else {
        await createRecord<MemoryRecord>('memories', {
          id: draftId,
          date,
          time: time || undefined,
          title: title.trim() || undefined,
          caption: caption.trim() || undefined,
          location: location.trim() || undefined,
          people,
          tags,
          favourite,
          isDiaryClip,
          mediaIds,
        });
        showToast({ title: 'Moment saved', tone: 'success' });
      }
      setEditorOpen(false);
      await loadMemories();
    } catch (err) {
      showToast({
        title: 'Failed to save moment',
        description: err instanceof Error ? err.message : 'Unexpected error',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleFavourite = async (memory: MemoryRecord) => {
    await updateRecord<MemoryRecord>('memories', memory.id, { favourite: !memory.favourite });
    await loadMemories();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('memories', deleteTarget.id);
    setDeleteTarget(null);
    setDetailMemory(null);
    showToast({ title: 'Moved to Recycle Bin', tone: 'info' });
    await loadMemories();
  };

  const handleMediaUploaded = (assets: MediaAssetRecord[]) => {
    setMediaIds((prev) => [...prev, ...assets.map((a) => a.id)]);
  };

  const renderMemoryCard = (mem: MemoryRecord) => (
    <Card key={mem.id} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)', fontWeight: 500 }}>
            {formatDisplayDate(mem.date)}
            {mem.time ? ` · ${mem.time}` : ''}
            {mem.isDiaryClip ? ' · Daily Diary' : ''}
          </div>
          {mem.title ? (
            <h3
              className="font-serif"
              style={{ fontSize: 'var(--text-lg)', fontWeight: 500, marginTop: 2 }}
            >
              {mem.title}
            </h3>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={() => void toggleFavourite(mem)}
            aria-label={mem.favourite ? 'Remove from favourites' : 'Mark as favourite'}
          >
            <Heart
              size={15}
              fill={mem.favourite ? 'var(--accent-gold)' : 'none'}
              color={mem.favourite ? 'var(--accent-gold)' : 'currentColor'}
            />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDetailMemory(mem)}>
            View
          </Button>
        </div>
      </div>

      {mem.mediaIds.length > 0 ? <MediaGallery mediaIds={mem.mediaIds} height={180} /> : null}

      {mem.caption ? (
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
          {mem.caption}
        </p>
      ) : null}

      {(mem.location || mem.people.length > 0 || mem.tags.length > 0) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-2)',
            fontSize: 'var(--text-xs)',
            color: 'var(--text-muted)',
          }}
        >
          {mem.location ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={12} />
              {mem.location}
            </span>
          ) : null}
          {mem.people.length > 0 ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Users size={12} />
              {mem.people.join(', ')}
            </span>
          ) : null}
          {mem.tags.map((tag) => (
            <span
              key={tag}
              style={{
                padding: '1px 7px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </Card>
  );

  return (
    <>
      <PageHeader
        eyebrow="Memories"
        title="Moments"
        subtitle="Your private chronological scrapbook and daily video diary."
        actions={
          <>
            <Button variant="secondary" onClick={() => openNewEditor(true)}>
              <Film size={15} />
              Daily Diary Clip
            </Button>
            <Button variant="primary" onClick={() => openNewEditor(false)}>
              <Plus size={15} />
              New Moment
            </Button>
          </>
        }
      />

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {(
            [
              { id: 'feed', label: 'Chronological' },
              { id: 'chapters', label: 'Monthly Chapters' },
              { id: 'diary', label: 'Daily Video Diary' },
              { id: 'favourites', label: 'Favourites' },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSearchParams({ tab: tab.id })}
            >
              {tab.label}
            </Button>
          ))}
        </div>
        <div style={{ width: 140 }}>
          <Select
            aria-label="Filter by year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            options={availableYears}
          />
        </div>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading moments…</p>
      ) : filteredMemories.length === 0 ? (
        <EmptyState
          icon={activeTab === 'favourites' ? <Star size={20} /> : <Camera size={20} />}
          title={
            activeTab === 'diary'
              ? 'No daily diary clips yet'
              : activeTab === 'favourites'
                ? 'No favourite moments yet'
                : 'No moments recorded yet'
          }
          description="Capture a photo, record a short daily video clip, or write a text memory. Only the date is required."
          actionLabel="Add First Moment"
          onAction={() => openNewEditor(activeTab === 'diary')}
        />
      ) : activeTab === 'chapters' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {chapters.map(([monthKey, items]) => (
            <section key={monthKey}>
              <h2
                className="font-serif"
                style={{
                  fontSize: 'var(--text-xl)',
                  marginBottom: 'var(--space-3)',
                  color: 'var(--accent-gold)',
                }}
              >
                {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
                  new Date(`${monthKey}-01T12:00:00`)
                )}{' '}
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                  ({items.length})
                </span>
              </h2>
              <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
                {items.map(renderMemoryCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          {filteredMemories.map(renderMemoryCard)}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingMemory ? 'Edit Moment' : isDiaryClip ? 'New Daily Diary Clip' : 'New Moment'}
      >
        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <DateInput label="Date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <TimeInput label="Time (optional)" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>

          <Input
            label="Title (optional)"
            placeholder="A quiet morning walk"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <Textarea
            label="Caption / Story (optional)"
            placeholder="What happened or how did it feel?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input
              label="Location (optional)"
              placeholder="City or spot"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <Input
              label="People (comma-separated)"
              placeholder="Alex, Sam"
              value={peopleText}
              onChange={(e) => setPeopleText(e.target.value)}
            />
          </div>

          <Input
            label="Tags (comma-separated)"
            placeholder="travel, sunset"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />

          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 'var(--text-sm)' }}>
              <input
                type="checkbox"
                checked={favourite}
                onChange={(e) => setFavourite(e.target.checked)}
              />
              Mark as favourite
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 'var(--text-sm)' }}>
              <input
                type="checkbox"
                checked={isDiaryClip}
                onChange={(e) => setIsDiaryClip(e.target.checked)}
              />
              Daily Video Diary entry (1–5s clip)
            </label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Photos & Videos
            </span>
            <MediaCapture
              parentModule="memory"
              parentId={draftId}
              date={date}
              role={isDiaryClip ? 'diary' : 'attachment'}
              onUploaded={handleMediaUploaded}
              compact
            />
            <MediaGallery
              mediaIds={mediaIds}
              onRemove={(id) => setMediaIds((prev) => prev.filter((item) => item !== id))}
              height={120}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 8 }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingMemory ? 'Save Changes' : 'Save Moment'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(detailMemory)}
        onClose={() => setDetailMemory(null)}
        title={detailMemory?.title || (detailMemory ? formatDisplayDate(detailMemory.date) : '')}
        description={
          detailMemory
            ? `${formatDisplayDate(detailMemory.date)}${detailMemory.time ? ` · ${detailMemory.time}` : ''}`
            : undefined
        }
        footer={
          detailMemory ? (
            <>
              <Button variant="danger" size="sm" onClick={() => setDeleteTarget(detailMemory)}>
                <Trash2 size={14} />
                Delete
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = detailMemory;
                  setDetailMemory(null);
                  openEditEditor(target);
                }}
              >
                Edit
              </Button>
            </>
          ) : undefined
        }
      >
        {detailMemory ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {detailMemory.mediaIds.length > 0 ? (
              <MediaGallery mediaIds={detailMemory.mediaIds} height={240} />
            ) : null}
            {detailMemory.caption ? (
              <p style={{ fontSize: 'var(--text-sm)', whiteSpace: 'pre-wrap' }}>
                {detailMemory.caption}
              </p>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Moment?"
        message="This moment will be moved to the 30-day Recycle Bin and can be restored from Settings."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </>
  );
}
