import { AlertTriangle, CheckCircle2, Clock, MinusCircle, Wrench } from 'lucide-react';
import { TONE_TEXT_CLASS, type SemanticTone } from '../../styles/theme';

interface StatusTextProps {
  label: string;
  tone: SemanticTone;
}

function renderStatusIcon(tone: SemanticTone) {
  const iconClass = 'w-3.5 h-3.5 shrink-0';
  switch (tone) {
    case 'nominal':
      return <CheckCircle2 className={iconClass} aria-hidden="true" />;
    case 'info':
      return <Clock className={iconClass} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={iconClass} aria-hidden="true" />;
    case 'danger':
      return <Wrench className={iconClass} aria-hidden="true" />;
    case 'neutral':
    default:
      return <MinusCircle className={iconClass} aria-hidden="true" />;
  }
}

export function StatusText({ label, tone }: StatusTextProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${TONE_TEXT_CLASS[tone]}`}>
      {renderStatusIcon(tone)}
      <span>{label}</span>
    </span>
  );
}
