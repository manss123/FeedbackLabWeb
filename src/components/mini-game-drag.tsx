import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
} from "@dnd-kit/core";

export function useMiniGameDragSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
}

export const miniGameCollision: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

export function MiniGameSlotPicker({
  label,
  value,
  options,
  order,
  onChange,
}: {
  label: string;
  value: number;
  options: readonly string[];
  order: readonly number[];
  onChange: (value: number) => void;
}) {
  return (
    <select
      aria-label={`เลือกคำตอบสำหรับ ${label}`}
      className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-base sm:text-sm"
      value={value}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
    >
      <option value={-1}>{value < 0 ? "แตะเพื่อเลือกคำตอบ" : "คืนคำตอบไปยังตัวเลือก"}</option>
      {order.map((id) => (
        <option key={id} value={id}>
          {options[id]}
        </option>
      ))}
    </select>
  );
}
