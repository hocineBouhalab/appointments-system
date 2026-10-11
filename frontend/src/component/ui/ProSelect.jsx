import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

const normalizeOptions = (options) =>
  options.map((option) => {
    if (typeof option === "string") {
      return { label: option, value: option, disabled: false };
    }
    return {
      label: option.label ?? option.value,
      value: option.value,
      disabled: option.disabled ?? false,
    };
  });

const ProSelect = ({
  options = [],
  value,
  onChange,
  placeholder = "Select option",
  disabled = false,
  className = "",
  buttonClassName = "",
  menuClassName = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef(null);
  const listRef = useRef(null);
  const normalizedOptions = useMemo(() => normalizeOptions(options), [options]);

  const selectedOption = useMemo(() => {
    return normalizedOptions.find((option) => option.value === value);
  }, [normalizedOptions, value]);

  const initialIndex = useMemo(() => {
    const selectedIndex = normalizedOptions.findIndex(
      (option) => option.value === value,
    );
    return selectedIndex >= 0 ? selectedIndex : 0;
  }, [normalizedOptions, value]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listRef.current) return;
    const activeElement = listRef.current.querySelector(
      `[data-index="${activeIndex}"]`,
    );
    if (activeElement) {
      activeElement.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, isOpen]);

  const commitSelection = (option) => {
    if (disabled || option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
  };

  const openDropdown = () => {
    setActiveIndex(initialIndex);
    setIsOpen(true);
  };

  const handleKeyboard = (event) => {
    if (disabled) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!isOpen) {
        openDropdown();
        return;
      }
      const option = normalizedOptions[activeIndex];
      if (option) {
        commitSelection(option);
      }
      return;
    }
    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (!isOpen) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => {
        const next = prev + 1;
        return next >= normalizedOptions.length ? 0 : next;
      });
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => {
        const next = prev - 1;
        return next < 0 ? normalizedOptions.length - 1 : next;
      });
    }
  };

  return (
    <div className={`relative w-full ${className}`} ref={wrapperRef}>
      <button
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={isOpen}
        aria-disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (isOpen) {
            setIsOpen(false);
          } else {
            openDropdown();
          }
        }}
        onKeyDown={handleKeyboard}
        className={`w-full h-11 rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 px-4 text-left text-sm font-semibold text-slate-700 shadow-[0_10px_22px_rgba(15,23,42,0.08)] transition-all duration-200 outline-none hover:border-blue-300 hover:shadow-[0_14px_26px_rgba(37,99,235,0.12)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${buttonClassName}`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className={`truncate ${selectedOption ? "text-slate-700" : "text-slate-400"}`}>
            {selectedOption?.label || placeholder}
          </span>
          <ChevronDown
            size={16}
            className={`shrink-0 text-slate-500 transition-transform duration-200 ${
              isOpen ? "rotate-180" : "rotate-0"
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div
          ref={listRef}
          role="listbox"
          className={`absolute top-[calc(100%+8px)] z-[1200] max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_22px_46px_rgba(15,23,42,0.2)] ${menuClassName}`}
        >
          {normalizedOptions.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <button
                key={`${option.value}-${index}`}
                type="button"
                role="option"
                data-index={index}
                aria-selected={isSelected}
                disabled={option.disabled}
                onClick={() => commitSelection(option)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`flex h-10 w-full items-center justify-between rounded-lg px-3 text-sm font-medium transition-all ${
                  option.disabled
                    ? "cursor-not-allowed opacity-50"
                    : isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-700 hover:bg-slate-50 cursor-pointer"
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && <Check size={15} className="text-blue-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProSelect;
