type BtfLogoProps = {
  className?: string;
};

export function BtfLogo({ className = "h-10 w-auto" }: BtfLogoProps) {
  return <img className={`object-contain ${className}`} src="/logo-trimmed.png" alt="Build the Future Educational Consult" />;
}
