import { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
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
} from '@/components/ui';
import { MediaCapture } from '@/components/MediaCapture';
import { MediaGallery } from '@/components/MediaGallery';
import { createRecord, listActiveRecords, softDeleteRecord } from '@/db/repository';
import type { MediaAssetRecord, PlaceRecord, PlaceVisitRecord } from '@/types/records';
import { formatDisplayDate, generateId, todayIsoDate } from '@/utils/date';
import { useToast } from '@/app/providers/ToastProvider';

export function PlacesPage() {
  const { showToast } = useToast();
  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [visits, setVisits] = useState<PlaceVisitRecord[]>([]);

  const [placeOpen, setPlaceOpen] = useState(false);
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [placeName, setPlaceName] = useState('');

  const [visitOpen, setVisitOpen] = useState(false);
  const [draftVisitId, setDraftVisitId] = useState(() => generateId());
  const [visitPlaceId, setVisitPlaceId] = useState('');
  const [visitDate, setVisitDate] = useState(todayIsoDate());
  const [experience, setExperience] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [visitMediaIds, setVisitMediaIds] = useState<string[]>([]);

  const [deleteVisitTarget, setDeleteVisitTarget] = useState<PlaceVisitRecord | null>(null);

  const loadAll = useCallback(async () => {
    const [p, v] = await Promise.all([
      listActiveRecords<PlaceRecord>('places'),
      listActiveRecords<PlaceVisitRecord>('placeVisits'),
    ]);
    v.sort((a, b) => b.date.localeCompare(a.date));
    setPlaces(p);
    setVisits(v);
    setVisitPlaceId((prev) => prev || p[0]?.id || '');
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreatePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!country.trim() || !city.trim() || !placeName.trim()) return;
    const created = await createRecord<PlaceRecord>('places', {
      date: todayIsoDate(),
      country: country.trim(),
      region: region.trim() || undefined,
      city: city.trim(),
      placeName: placeName.trim(),
    });
    setPlaceOpen(false);
    setCountry('');
    setRegion('');
    setCity('');
    setPlaceName('');
    setVisitPlaceId(created.id);
    showToast({ title: 'Place added', tone: 'success' });
    await loadAll();
  };

  const openNewVisit = (presetPlaceId?: string) => {
    setDraftVisitId(generateId());
    setVisitPlaceId(presetPlaceId ?? places[0]?.id ?? '');
    setVisitDate(todayIsoDate());
    setExperience('');
    setVisitNotes('');
    setVisitMediaIds([]);
    setVisitOpen(true);
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitPlaceId || !experience.trim()) return;
    await createRecord<PlaceVisitRecord>('placeVisits', {
      id: draftVisitId,
      placeId: visitPlaceId,
      date: visitDate,
      experience: experience.trim(),
      notes: visitNotes.trim() || undefined,
      mediaIds: visitMediaIds,
    });
    setVisitOpen(false);
    showToast({ title: 'Visit recorded', tone: 'success' });
    await loadAll();
  };

  const handleDeleteVisit = async () => {
    if (!deleteVisitTarget) return;
    await softDeleteRecord('placeVisits', deleteVisitTarget.id);
    setDeleteVisitTarget(null);
    await loadAll();
  };

  const placeMap = new Map(places.map((p) => [p.id, p]));

  return (
    <>
      <PageHeader
        eyebrow="Experiences"
        title="Places"
        subtitle="Manual place & multi-visit log—no background location tracking."
        actions={
          <>
            <Button variant="secondary" onClick={() => setPlaceOpen(true)}>
              <Plus size={15} />
              New Place
            </Button>
            {places.length > 0 ? (
              <Button variant="primary" onClick={() => openNewVisit()}>
                <Plus size={15} />
                Log Visit
              </Button>
            ) : null}
          </>
        }
      />

      {places.length === 0 ? (
        <EmptyState
          icon={<MapPin size={20} />}
          title="No places recorded yet"
          description="Add a place (country, region, city, spot) and log as many visits as you make over the years."
          actionLabel="Add First Place"
          onAction={() => setPlaceOpen(true)}
        />
      ) : (
        <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-3)' }}>
            {places.map((p) => {
              const count = visits.filter((v) => v.placeId === p.id).length;
              return (
                <Card key={p.id} style={{ padding: 'var(--space-4)' }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                    {p.city}
                    {p.region ? `, ${p.region}` : ''} · {p.country}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 'var(--text-md)', marginTop: 2 }}>
                    {p.placeName}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                    <span className="tabular-nums" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      {count} visit{count === 1 ? '' : 's'}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => openNewVisit(p.id)}>
                      + Visit
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <div>
            <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, marginBottom: 'var(--space-3)' }}>
              Chronological Visit History
            </h2>
            {visits.length === 0 ? (
              <EmptyState
                title="No visits logged yet"
                description="Log your first visit to one of your saved places."
                actionLabel="Log Visit"
                onAction={() => openNewVisit()}
              />
            ) : (
              <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
                {visits.map((v) => {
                  const place = placeMap.get(v.placeId);
                  return (
                    <Card key={v.id} style={{ padding: 'var(--space-4)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                            {formatDisplayDate(v.date)}
                            {place ? ` · ${place.placeName} (${place.city}, ${place.country})` : ''}
                          </div>
                          <div style={{ fontWeight: 500, marginTop: 4 }}>{v.experience}</div>
                          {v.notes ? (
                            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>
                              {v.notes}
                            </p>
                          ) : null}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          aria-label="Delete visit"
                          onClick={() => setDeleteVisitTarget(v)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                      {v.mediaIds.length > 0 ? (
                        <div style={{ marginTop: 'var(--space-3)' }}>
                          <MediaGallery mediaIds={v.mediaIds} height={130} />
                        </div>
                      ) : null}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <Dialog open={placeOpen} onClose={() => setPlaceOpen(false)} title="Add Place">
        <form onSubmit={handleCreatePlace} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Input label="Specific Place" placeholder="Cubbon Park" value={placeName} onChange={(e) => setPlaceName(e.target.value)} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} required />
            <Input label="State / Region (optional)" value={region} onChange={(e) => setRegion(e.target.value)} />
          </div>
          <Input label="Country" value={country} onChange={(e) => setCountry(e.target.value)} required />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setPlaceOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Place</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={visitOpen} onClose={() => setVisitOpen(false)} title="Log Place Visit">
        <form onSubmit={handleCreateVisit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <Select
            label="Place"
            value={visitPlaceId}
            onChange={(e) => setVisitPlaceId(e.target.value)}
            options={places.map((p) => ({ value: p.id, label: `${p.placeName} (${p.city})` }))}
          />
          <DateInput label="Date Visited" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} required />
          <Textarea
            label="Experience Description"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            required
          />
          <Textarea
            label="Notes (optional)"
            value={visitNotes}
            onChange={(e) => setVisitNotes(e.target.value)}
            style={{ minHeight: 60 }}
          />
          <MediaCapture
            parentModule="place_visit"
            parentId={draftVisitId}
            date={visitDate}
            onUploaded={(assets: MediaAssetRecord[]) =>
              setVisitMediaIds((prev) => [...prev, ...assets.map((a) => a.id)])
            }
            compact
          />
          <MediaGallery
            mediaIds={visitMediaIds}
            onRemove={(id) => setVisitMediaIds((prev) => prev.filter((m) => m !== id))}
            height={100}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            <Button variant="ghost" onClick={() => setVisitOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Visit</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteVisitTarget)}
        onClose={() => setDeleteVisitTarget(null)}
        onConfirm={() => void handleDeleteVisit()}
        title="Delete Visit?"
        message="This visit record will be moved to the 30-day Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        destructive
      />
    </>
  );
}
