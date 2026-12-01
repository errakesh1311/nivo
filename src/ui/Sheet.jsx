import { createContext, useContext } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { useNav } from "../nav.js";

const Ctx = createContext({ controls: null, close: () => {} });
export const useSheet = () => useContext(Ctx);

function Frame({ children }) {
  const close = useNav((s) => s.close);
  const controls = useDragControls();
  return (
    <>
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={close} />
      <motion.div
        className="sheet"
        role="dialog"
        aria-modal="true"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 32, stiffness: 340 }}
        drag="y"
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, i) => {
          if (i.offset.y > 110 || i.velocity.y > 650) close();
        }}
      >
        <Ctx.Provider value={{ controls, close }}>{children}</Ctx.Provider>
      </motion.div>
    </>
  );
}

export default function SheetHost({ render }) {
  const sheet = useNav((s) => s.sheet);
  return <AnimatePresence>{sheet && <Frame key={sheet.key}>{render(sheet)}</Frame>}</AnimatePresence>;
}
