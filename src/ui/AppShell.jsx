export default function AppShell({
  children,
  prefersReducedMotion,
  qualityMode,
  runtimePolicy = null,
}) {
  return (
    <div
      className={`app-shell quality-${qualityMode}${
        prefersReducedMotion ? " reduced-motion" : ""
      }${runtimePolicy ? ` interaction-${runtimePolicy.interactionMode} form-${runtimePolicy.formFactor}` : ""}`}
    >
      {children}
    </div>
  );
}
