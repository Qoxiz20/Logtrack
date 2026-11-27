'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { Card, Highlight, SkeletonList } from '@/components/ui';
import { inBox } from '@/components/CrewSelect';

// Team Roster is READ-ONLY. Everyone is added, changed and removed in LHG Journey;
// this page only shows who Journey is currently offering to Wheels, and in which box.
const BOXES = [
  { slot: 'driver', label: 'Drivers' },
  { slot: 'foreman', label: 'Foremen' },
  { slot: 'loader', label: 'Loaders' },
];

export default function PeoplePage() {
  const router = useRouter();
  const [people, setPeople] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    const { data } = await supabase.from('people').select('id, name, role, department, position, employee_id, active').order('name');
    setPeople(data || []);
    const { data: r } = await supabase.from('app_name_rules').select('slot, department, position').eq('app_key', 'wheels');
    setRules(r || []);
    setLoading(false);
  }

  const linked = people.filter((p) => p.employee_id && p.active);
  const oldEntries = people.filter((p) => !p.employee_id);

  return (
    <Shell title="Team roster" subtitle="Everyone comes from LHG Journey">
      {loading ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <Highlight tone="sky" icon="person">
            People can’t be added or removed here. To add someone, change a position, or stop someone appearing, do it
            in LHG Journey; this list follows automatically. Which box a person appears in is decided by the Wheels
            rules in Journey → Settings.
          </Highlight>

          {BOXES.map(({ slot, label }) => {
            const inThisBox = linked.filter((p) => inBox(p, slot, rules));
            return (
              <Card key={slot}>
                <h2 className="font-bold text-ink mb-2">{label}</h2>
                {inThisBox.length === 0 && (
                  <p className="text-sm text-muted normal-case">Nobody yet — set the {label.toLowerCase()} rule in Journey → Settings.</p>
                )}
                {inThisBox.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 min-h-[48px] border-b border-line last:border-0">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-xs text-muted text-right">{[p.position, p.department].filter(Boolean).join(' · ')}</span>
                  </div>
                ))}
              </Card>
            );
          })}

          {oldEntries.length > 0 && (
            <Card className="!bg-canvas">
              <h2 className="font-bold text-muted mb-1">Old Wheels-only names — no longer selectable</h2>
              <p className="text-xs text-muted mb-3 normal-case">
                These were typed in directly in Wheels before everything moved to Journey, so they aren’t linked to
                anyone. They no longer appear in the dropdowns (old logs keep their names). If one of them still
                works here, add them in Journey with the same name or nickname and they’ll link automatically.
              </p>
              {oldEntries.map((p) => (
                <div key={p.id} className="flex items-center justify-between min-h-[40px] text-sm text-muted">
                  <span>{p.name}</span>
                  <span className="text-xs">{p.role || ''}</span>
                </div>
              ))}
            </Card>
          )}
        </>
      )}
    </Shell>
  );
}
