import { useAtom } from 'jotai';
import { Activity, Heart, Moon, PersonStanding, Sun, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { bodyProfileAtom, cyclePanelOpenAtom, labelsAtom, themeAtom } from '@/core/state/atoms';
import { BODY_PROFILES } from '@/core/model/profiles';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useEngine } from './useEngine';
import { BackupMenu } from './notes/BackupMenu';
import { useMachines } from './machines';

export function Toolbar() {
  const engine = useEngine();
  const { isolate } = useMachines();
  const [theme, setTheme] = useAtom(themeAtom);
  const [labels, setLabels] = useAtom(labelsAtom);
  const [cycleOpen, setCycleOpen] = useAtom(cyclePanelOpenAtom);
  const [profile, setProfile] = useAtom(bodyProfileAtom);
  const go = (id: 'body' | 'heart-anterior' | 'heart-posterior') => {
    isolate.send({ type: 'EXIT' });
    if (id === 'body') engine.resetView();
    else engine.viewFrom('heart', id === 'heart-anterior' ? [0.25, 0.12, 1] : [-0.15, 0.15, -1], 1.6);
  };

  return (
    <div className="absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border bg-card/85 p-1 shadow-lg backdrop-blur-md">
      <ToggleGroup type="single" size="sm" value={profile} onValueChange={(v) => v && setProfile(v)} aria-label="Body profile">
        {BODY_PROFILES.map((p) => (
          <ToggleGroupItem key={p.id} value={p.id} className="h-8 px-2.5 text-xs" title={p.description}>
            {p.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('body')}>
        <PersonStanding className="size-4" /> Full body
      </Button>
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('heart-anterior')}>
        <Heart className="size-4" /> Heart
      </Button>
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('heart-posterior')}>
        Posterior
      </Button>
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Button size="sm" variant={labels ? 'secondary' : 'ghost'} className="h-8 text-xs" onClick={() => setLabels(!labels)}>
        <Tag className="size-4" /> Labels
      </Button>
      <Button size="sm" variant={cycleOpen ? 'secondary' : 'ghost'} className="h-8 text-xs" onClick={() => setCycleOpen(!cycleOpen)}>
        <Activity className="size-4" /> Cardiac cycle
      </Button>
      <BackupMenu compact />
      <Button size="icon" variant="ghost" className="size-8" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
    </div>
  );
}
