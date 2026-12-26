export function DesertBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-night" />
      <div className="absolute inset-0 animate-twinkle backdrop-stars" />
      <div className="absolute -top-72 left-1/2 -ml-56 h-[28rem] w-[28rem] animate-drift rounded-full backdrop-sun sm:-top-64 sm:-ml-72 sm:h-[36rem] sm:w-[36rem]" />
      <svg
        className="absolute inset-x-0 bottom-0 h-40 w-full sm:h-56"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
      >
        <path fill="var(--color-plum)" opacity="0.5" d="M0 224c240-64 480 32 720 0s480-32 720-16v112H0Z" />
        <path fill="var(--color-ember)" opacity="0.45" d="M0 272c260-48 520 32 780 0s460-40 660-8v56H0Z" />
        <path fill="var(--color-night-soft)" d="M0 304c320-32 640 16 960-8 180-14 340 8 480 0v24H0Z" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-56 opacity-30 backdrop-halftone" />
      <div className="absolute inset-0 grain-overlay" />
    </div>
  );
}