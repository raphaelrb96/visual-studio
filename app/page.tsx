import { HardwareShell } from '@/components/landing/HardwareShell';
import { InteractiveOnboarding } from '@/components/landing/InteractiveOnboarding';

export default function Home() {
  return (
    <HardwareShell centerContent>
      <InteractiveOnboarding />
    </HardwareShell>
  );
}
