export function SectionDivider() {
  return (
    <div
      aria-hidden="true"
      className="home-divider relative mx-auto flex max-w-7xl items-center justify-center px-5 py-3"
    >
      <span className="gilded-rule animate-ceremony-slow" />
      <span className="animate-diamond absolute h-2.5 w-2.5 bg-party-light shadow-[0_0_18px_var(--party-light)]" />
    </div>
  );
}
