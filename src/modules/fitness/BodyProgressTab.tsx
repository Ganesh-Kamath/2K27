import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DateInput,
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { MediaCapture } from '@/components/MediaCapture';
import { MediaGallery } from '@/components/MediaGallery';
import { createRecord, listActiveRecords, softDeleteRecord } from '@/db/repository';
import type { BodyMeasurement, BodyProgressRecord, MediaAssetRecord } from '@/types/records';
import { formatDisplayDate, generateId, todayIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

export function BodyProgressTab() {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<BodyProgressRecord[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftId, setDraftId] = useState(() => generateId());

  const [date, setDate] = useState(todayIsoDate());
  const [isBaseline, setIsBaseline] = useState(false);
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPercent, setBodyFatPercent] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [hipsCm, setHipsCm] = useState('');
  const [armsCm, setArmsCm] = useState('');
  const [thighsCm, setThighsCm] = useState('');
  const [customMeasurements, setCustomMeasurements] = useState<BodyMeasurement[]>([]);
  const [frontMediaId, setFrontMediaId] = useState<string | undefined>();
  const [backMediaId, setBackMediaId] = useState<string | undefined>();
  const [sideMediaId, setSideMediaId] = useState<string | undefined>();
  const [notes, setNotes] = useState('');

  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<BodyProgressRecord | null>(null);

  const loadSessions = useCallback(async () => {
    const rows = await listActiveRecords<BodyProgressRecord>('bodyProgress');
    rows.sort((a, b) => b.date.localeCompare(a.date));
    setSessions(rows);
    if (rows.length >= 2) {
      setCompareA((prev) => prev || rows[rows.length - 1]!.id);
      setCompareB((prev) => prev || rows[0]!.id);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const openNew = (baselinePreset = false) => {
    setDraftId(generateId());
    setDate(baselinePreset ? '2027-01-01' : todayIsoDate());
    setIsBaseline(baselinePreset);
    setWeightKg('');
    setBodyFatPercent('');
    setChestCm('');
    setWaistCm('');
    setHipsCm('');
    setArmsCm('');
    setThighsCm('');
    setCustomMeasurements([]);
    setFrontMediaId(undefined);
    setBackMediaId(undefined);
    setSideMediaId(undefined);
    setNotes('');
    setEditorOpen(true);
  };

  const toNum = (v: string) => {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await createRecord<BodyProgressRecord>('bodyProgress', {
      id: draftId,
      date,
      isBaseline,
      weightKg: toNum(weightKg),
      bodyFatPercent: toNum(bodyFatPercent),
      chestCm: toNum(chestCm),
      waistCm: toNum(waistCm),
      hipsCm: toNum(hipsCm),
      armsCm: toNum(armsCm),
      thighsCm: toNum(thighsCm),
      customMeasurements: customMeasurements.filter((m) => m.label.trim() !== ''),
      frontMediaId,
      backMediaId,
      sideMediaId,
      notes: notes.trim() || undefined,
    });
    setEditorOpen(false);
    showToast({
      title: isBaseline ? 'Baseline session saved' : 'Body progress saved',
      tone: 'success',
    });
    await loadSessions();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await softDeleteRecord('bodyProgress', deleteTarget.id);
    setDeleteTarget(null);
    await loadSessions();
  };

  const hasBaseline = sessions.some((s) => s.isBaseline);
  const sessionA = sessions.find((s) => s.id === compareA);
  const sessionB = sessions.find((s) => s.id === compareB);

  const deltaText = (a?: number, b?: number, unit = '') => {
    if (a === undefined || b === undefined) return '—';
    const diff = Number((b - a).toFixed(1));
    const sign = diff > 0 ? '+' : '';
    return `${a}${unit} → ${b}${unit} (${sign}${diff}${unit})`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600 }}>Body Progress</h2>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Original photos and measurements are preserved with their exact dates.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!hasBaseline ? (
            <Button variant="sage" size="sm" onClick={() => openNew(true)}>
              Record Jan 1 Baseline
            </Button>
          ) : null}
          <Button variant="primary" size="sm" onClick={() => openNew(false)}>
            <Plus size={14} />
            New Session / Weight
          </Button>
        </div>
      </div>

      {sessions.length >= 2 ? (
        <Card>
          <CardHeader title="Compare Two Sessions" subtitle="Select any two dates to compare measurements and photos." />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
            <Select
              label="Earlier / Session A"
              value={compareA}
              onChange={(e) => setCompareA(e.target.value)}
              options={sessions.map((s) => ({
                value: s.id,
                label: `${formatDisplayDate(s.date)}${s.isBaseline ? ' (Baseline)' : ''}`,
              }))}
            />
            <Select
              label="Later / Session B"
              value={compareB}
              onChange={(e) => setCompareB(e.target.value)}
              options={sessions.map((s) => ({
                value: s.id,
                label: `${formatDisplayDate(s.date)}${s.isBaseline ? ' (Baseline)' : ''}`,
              }))}
            />
          </div>
          {sessionA && sessionB ? (
            <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
              <div
                className="tabular-nums"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 8,
                  fontSize: 'var(--text-xs)',
                }}
              >
                <div>Weight: {deltaText(sessionA.weightKg, sessionB.weightKg, ' kg')}</div>
                <div>Body Fat: {deltaText(sessionA.bodyFatPercent, sessionB.bodyFatPercent, '%')}</div>
                <div>Waist: {deltaText(sessionA.waistCm, sessionB.waistCm, ' cm')}</div>
                <div>Chest: {deltaText(sessionA.chestCm, sessionB.chestCm, ' cm')}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>
                    {formatDisplayDate(sessionA.date)}
                  </div>
                  <MediaGallery
                    mediaIds={[sessionA.frontMediaId, sessionA.backMediaId, sessionA.sideMediaId].filter(
                      (x): x is string => Boolean(x)
                    )}
                    height={120}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>
                    {formatDisplayDate(sessionB.date)}
                  </div>
                  <MediaGallery
                    mediaIds={[sessionB.frontMediaId, sessionB.backMediaId, sessionB.sideMediaId].filter(
                      (x): x is string => Boolean(x)
                    )}
                    height={120}
                  />
                </div>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {sessions.length === 0 ? (
        <EmptyState
          title="No body progress entries yet"
          description="Start with your January 1 baseline—weight, measurements, and optional front, back, and side photos."
          actionLabel="Record Baseline"
          onAction={() => openNew(true)}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          {sessions.map((s) => {
            const photoIds = [s.frontMediaId, s.backMediaId, s.sideMediaId].filter((x): x is string =>
              Boolean(x)
            );
            return (
              <Card key={s.id} style={{ padding: 'var(--space-4)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-sage)', fontWeight: 600 }}>
                      {formatDisplayDate(s.date)}
                      {s.isBaseline ? ' · BASELINE' : ''}
                    </div>
                    <div className="tabular-nums" style={{ fontWeight: 600, marginTop: 4 }}>
                      {s.weightKg !== undefined ? `${s.weightKg} kg` : 'Weight not logged'}
                      {s.bodyFatPercent !== undefined ? ` · ${s.bodyFatPercent}% BF` : ''}
                      {s.waistCm !== undefined ? ` · Waist ${s.waistCm} cm` : ''}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label="Delete session"
                    onClick={() => setDeleteTarget(s)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
                {photoIds.length > 0 ? (
                  <div style={{ marginTop: 'var(--space-3)' }}>
                    <MediaGallery mediaIds={photoIds} height={130} />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={isBaseline ? 'January 1 Body Baseline' : 'Log Body Progress'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', alignItems: 'end' }}>
            <DateInput label="Date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 'var(--text-sm)', paddingBottom: 10 }}>
              <input
                type="checkbox"
                checked={isBaseline}
                onChange={(e) => setIsBaseline(e.target.checked)}
              />
              Mark as Baseline
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="Weight (kg)" type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
            <Input label="Body Fat (%)" type="number" step="0.1" value={bodyFatPercent} onChange={(e) => setBodyFatPercent(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
            <Input label="Chest (cm)" type="number" step="0.1" value={chestCm} onChange={(e) => setChestCm(e.target.value)} />
            <Input label="Waist (cm)" type="number" step="0.1" value={waistCm} onChange={(e) => setWaistCm(e.target.value)} />
            <Input label="Hips (cm)" type="number" step="0.1" value={hipsCm} onChange={(e) => setHipsCm(e.target.value)} />
            <Input label="Arms (cm)" type="number" step="0.1" value={armsCm} onChange={(e) => setArmsCm(e.target.value)} />
            <Input label="Thighs (cm)" type="number" step="0.1" value={thighsCm} onChange={(e) => setThighsCm(e.target.value)} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ui-field__label">Custom Measurements</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setCustomMeasurements((prev) => [...prev, { label: '', value: 0, unit: 'cm' }])
                }
              >
                + Add Custom
              </Button>
            </div>
            {customMeasurements.map((m, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 6 }}>
                <Input
                  placeholder="Calves"
                  value={m.label}
                  onChange={(e) =>
                    setCustomMeasurements((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                />
                <Input
                  type="number"
                  step="0.1"
                  value={String(m.value)}
                  onChange={(e) =>
                    setCustomMeasurements((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, value: Number(e.target.value) || 0 } : item
                      )
                    )
                  }
                />
                <Input
                  value={m.unit}
                  onChange={(e) =>
                    setCustomMeasurements((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, unit: e.target.value } : item))
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            <span className="ui-field__label">Progress Photos (all optional)</span>
            <div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>
                Front-facing {frontMediaId ? '✓ attached' : ''}
              </div>
              <MediaCapture
                parentModule="body_progress"
                parentId={draftId}
                date={date}
                role="front"
                accept="image/*"
                compact
                onUploaded={(assets: MediaAssetRecord[]) => setFrontMediaId(assets[0]?.id)}
              />
            </div>
            <div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>
                Back-facing {backMediaId ? '✓ attached' : ''}
              </div>
              <MediaCapture
                parentModule="body_progress"
                parentId={draftId}
                date={date}
                role="back"
                accept="image/*"
                compact
                onUploaded={(assets: MediaAssetRecord[]) => setBackMediaId(assets[0]?.id)}
              />
            </div>
            <div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>
                Side-facing {sideMediaId ? '✓ attached' : ''}
              </div>
              <MediaCapture
                parentModule="body_progress"
                parentId={draftId}
                date={date}
                role="side"
                accept="image/*"
                compact
                onUploaded={(assets: MediaAssetRecord[]) => setSideMediaId(assets[0]?.id)}
              />
            </div>
          </div>

          <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 64 }} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Session
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Body Progress Session?"
        message="This session will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </div>
  );
}
