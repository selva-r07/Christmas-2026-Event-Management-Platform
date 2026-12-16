import { ArrowLeft } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils';

interface AnimatedBackButtonProps {
  label: string;
  compactLabel?: string;
  onClick: () => void;
  className?: string;
  ariaLabel?: string;
}

export function AnimatedBackButton({
  label,
  compactLabel,
  onClick,
  className,
  ariaLabel,
}: AnimatedBackButtonProps) {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      initial={reduceMotion ? false : { opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={reduceMotion ? undefined : { x: -2 }}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={cn(
        'group inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-[12px]',
        'bg-white/[0.07] hover:bg-white/[0.12] active:bg-white/[0.15]',
        'border border-white/[0.12] hover:border-[#0A84FF]/45',
        'text-[13px] font-medium text-on-surface shadow-[inset_0_0.5px_0_0_rgba(255,255,255,0.14)]',
        'transition-colors select-none shrink-0 cursor-pointer',
        className
      )}
    >
      <motion.span
        aria-hidden="true"
        className="inline-flex items-center justify-center text-[#0A84FF]"
        animate={reduceMotion ? undefined : { x: [0, -2.5, 0] }}
        transition={
          reduceMotion
            ? undefined
            : { duration: 1.8, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }
        }
      >
        <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
      </motion.span>
      {compactLabel ? (
        <>
          <span className="sm:hidden">{compactLabel}</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : (
        <span>{label}</span>
      )}
    </motion.button>
  );
}
