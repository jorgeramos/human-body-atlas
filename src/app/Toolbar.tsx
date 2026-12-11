import { useAtom } from 'jotai';
import { Activity, Heart, Layers, Moon, PersonStanding, Sun, Tag } from 'lucide-react';
import { Vector3 } from 'three';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cyclePanelOpenAtom, labelsAtom, themeAtom } from '@/core/state/atoms';
import { CARDIOVASCULAR } from '@/modules/cardiovascular/content';
import { useCardio, useEngine } from './useEngine';
import { useMachines } from './machines';

const view = (id: string) => CARDIOVASCULAR.views.find((v) => v.id === id)!;

export function Toolbar() {
  const engine = useEngine();
  const { isolate } = useMachines();
  const cardio = useCardio();
  const [theme, setTheme] = useAtom(themeAtom);
  const [labels, setLabels] = useAtom(labelsAtom);
  const [cycleOpen, setCycleOpen] = useAtom(cyclePanelOpenAtom);
  const go = (id: string) => {
    const v = view(id);
    isolate.send({ type: 'EXIT' });
    engine.flyTo(new Vector3(...v.position), new Vector3(...v.target));
  };

  return (
    <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1 rounded-xl border bg-card/85 p-1 shadow-lg backdrop-blur-md">
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('body')}>
        <PersonStanding className="size-4" /> Full body
      </Button>
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('heart-anterior')}>
        <Heart className="size-4" /> Heart
      </Button>
      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => go('heart-posterior')}>
        Posterior
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="h-8 text-xs"
        onClick={() => {
          isolate.send({ type: 'EXIT' });
          engine.setVisible('cv.wall', true);
          engine.select('cv.wall');
          const v = cardio.wall.view();
          engine.flyTo(v.position, v.target);
        }}
      >
        <Layers className="size-4" /> Heart wall
      </Button>
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Button size="sm" variant={labels ? 'secondary' : 'ghost'} className="h-8 text-xs" onClick={() => setLabels(!labels)}>
        <Tag className="size-4" /> Labels
      </Button>
      <Button size="sm" variant={cycleOpen ? 'secondary' : 'ghost'} className="h-8 text-xs" onClick={() => setCycleOpen(!cycleOpen)}>
        <Activity className="size-4" /> Cardiac cycle
      </Button>
      <Button size="icon" variant="ghost" className="size-8" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
    </div>
  );
}
