import { Dialog } from "../../ui/Dialog.tsx";

export default function DegreeDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Degree" onClose={onClose}>
      x
    </Dialog>
  );
}
