export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-ploy text-lg font-bold text-white shadow-sm">
        P
      </span>
      <span
        className={`text-xl font-semibold tracking-tight ${
          light ? "text-white" : "text-gray-800"
        }`}
      >
        ploy
        <span className="text-ploy">.</span>
      </span>
    </div>
  );
}
