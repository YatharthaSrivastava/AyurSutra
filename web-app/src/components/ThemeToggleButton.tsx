import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

interface ThemeToggleButtonProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggleButton({ className = "", showLabel = false }: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-[#d4a373] border border-[#d4a373]/40 shadow-sm transition-all cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#d4a373]/60 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#f3cfa0] transition-transform duration-200" />
      ) : (
        <Moon className="w-4 h-4 text-[#d4a373] transition-transform duration-200" />
      )}
      {showLabel && (
        <span className="text-[11px] font-bold tracking-wide text-white/95 hidden sm:inline">
          {isDark ? "Light" : "Dark"}
        </span>
      )}
    </button>
  );
}
