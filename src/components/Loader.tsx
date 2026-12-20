import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface LoaderProps {
  visible: boolean;
}

/**
 * Full-screen loader with a single pulsing cream indicator.
 * Fades out smoothly over 1s once fonts and scene are ready.
 */
export function Loader({ visible }: LoaderProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="sahayak-loader"
          role="status"
          aria-live="polite"
          aria-label="Loading SAHAYAK AI"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.01 : 1,
            ease: 'easeOut',
          }}
          className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-[#061812]"
        >
          <motion.span
            className="h-[calc(9*var(--u))] min-h-[6px] w-[calc(9*var(--u))] min-w-[6px] rounded-full bg-[#F5EFE2]"
            animate={
              prefersReducedMotion
                ? undefined
                : { scale: [1, 0.4, 1], opacity: [1, 0.4, 1] }
            }
            transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
