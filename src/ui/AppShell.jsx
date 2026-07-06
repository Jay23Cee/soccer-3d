export default function AppShell({
  children,
  prefersReducedMotion,
  qualityMode,
  runtimePolicy = null,
}) {
  const runtimeClasses = runtimePolicy
    ? ` interaction-${runtimePolicy.interactionMode} form-${runtimePolicy.formFactor} orientation-${runtimePolicy.orientation}`
    : "";

  return (
    <div
      className={`app-shell quality-${qualityMode}${prefersReducedMotion ? " reduced-motion" : ""}${runtimeClasses}`}
    >
      {children}
    </div>
  );
}
