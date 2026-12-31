import {
  IoAddOutline,
  IoCalendarOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoExitOutline,
  IoTimeOutline,
} from "react-icons/io5";

export const WorkingHoursSection = ({
  workingHours,
  handleWorkingHoursChange,
  saveWorkingHours,
  t,
}) => (
  <div id="working-hours-settings" className="profile-card business-card mt-8">
    <div className="profile-card-head">
      <div className="profile-card-icon business-icon-bg">
        <IoTimeOutline className="profile-icon" />
      </div>
      <div className="profile-card-text">
        <h1>{t("settings.workingHours")}</h1>
        <h4>{t("settings.workingHoursDesc")}</h4>
      </div>
    </div>

    <div className="profile-card-list">
      {Object.keys(workingHours).map((day) => (
        <div key={day} className="profile-card-item working-hour-item">
          <div className="item-left">
            <span className="day-name">{t(`settings.days.${day}`)}</span>
          </div>
          <div
            className={`working-hours-controls ${workingHours[day].isOpen === false ? "is-day-closed" : ""}`}
          >
            {workingHours[day].isOpen !== false && (
              <div className="flex flex-col gap-3 w-full">
                <div className="time-inputs-row flex items-center justify-between w-full">
                  <div className="time-inputs">
                    <input
                      type="time"
                      value={workingHours[day].start}
                      onChange={(e) =>
                        handleWorkingHoursChange(day, "start", e.target.value)
                      }
                      className="time-input"
                    />
                    <span className="time-separator text-xs opacity-50 px-1">
                      {t("common.to")}
                    </span>
                    <input
                      type="time"
                      value={workingHours[day].end}
                      onChange={(e) =>
                        handleWorkingHoursChange(day, "end", e.target.value)
                      }
                      className="time-input"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      className={`break-toggle-btn flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${workingHours[day].hasBreak ? "bg-orange-50 text-orange-600 ring-1 ring-orange-200" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}
                      onClick={() =>
                        handleWorkingHoursChange(
                          day,
                          "hasBreak",
                          !workingHours[day].hasBreak,
                        )
                      }
                    >
                      <IoExitOutline
                        size={14}
                        className={
                          workingHours[day].hasBreak ? "rotate-180" : ""
                        }
                      />
                      {workingHours[day].hasBreak
                        ? t("settings.removeBreak")
                        : t("settings.addBreak")}
                    </button>

                    <button
                      className={`toggle-closed-btn ${workingHours[day].isOpen === false ? "is-closed" : ""}`}
                      onClick={() =>
                        handleWorkingHoursChange(
                          day,
                          "isOpen",
                          !workingHours[day].isOpen,
                        )
                      }
                    >
                      {workingHours[day].isOpen === false
                        ? t("common.open")
                        : t("common.close")}
                    </button>
                  </div>
                </div>

                {workingHours[day].hasBreak && (
                  <div className="break-inputs-row flex items-center gap-4 pl-4 border-l-2 border-orange-200 animate-in fade-in slide-in-from-left-2 duration-200">
                    <div className="flex items-center gap-2 text-orange-600">
                      <IoExitOutline size={14} className="rotate-180" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">
                        {t("settings.breakTime")}:
                      </span>
                    </div>
                    <div className="time-inputs break-time-inputs">
                      <input
                        type="time"
                        value={workingHours[day].breakStart}
                        onChange={(e) =>
                          handleWorkingHoursChange(
                            day,
                            "breakStart",
                            e.target.value,
                          )
                        }
                        className="time-input break-input"
                      />
                      <span className="time-separator text-xs opacity-50 px-1">
                        {t("common.to")}
                      </span>
                      <input
                        type="time"
                        value={workingHours[day].breakEnd}
                        onChange={(e) =>
                          handleWorkingHoursChange(
                            day,
                            "breakEnd",
                            e.target.value,
                          )
                        }
                        className="time-input break-input"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {workingHours[day].isOpen === false && (
              <div className="flex items-center justify-between w-full">
                <span className="closed-label text-slate-400 italic text-sm">
                  {t("common.closed")}
                </span>
                <button
                  className={`toggle-closed-btn ${workingHours[day].isOpen === false ? "is-closed" : ""}`}
                  onClick={() =>
                    handleWorkingHoursChange(
                      day,
                      "isOpen",
                      !workingHours[day].isOpen,
                    )
                  }
                >
                  {workingHours[day].isOpen === false
                    ? t("common.open")
                    : t("common.close")}
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
      <div className="profile-card-item save-section">
        <button
          className="form-btn form-btn-save w-full justify-center"
          onClick={saveWorkingHours}
        >
          <IoCheckmarkOutline /> {t("settings.saveWorkingHours")}
        </button>
      </div>
    </div>
  </div>
);

export const HolidaysSection = ({
  holidays,
  newHoliday,
  setNewHoliday,
  addHoliday,
  getHijriDate,
  removeHoliday,
  saveHolidays,
  t,
}) => (
  <div id="holidays-settings" className="profile-card holiday-card mt-8">
    <div className="profile-card-head">
      <div className="profile-card-icon holiday-icon-bg">
        <IoCalendarOutline className="profile-icon" />
      </div>
      <div className="profile-card-text">
        <h1>{t("settings.holidays")}</h1>
        <h4>{t("settings.holidaysDesc")}</h4>
      </div>
    </div>

    <div className="profile-card-list">
      <div className="profile-card-item holiday-input-section">
        <div className="holiday-input-group">
          <input
            type="date"
            value={newHoliday}
            min={new Date().toISOString().split("T")[0]}
            onChange={(e) => setNewHoliday(e.target.value)}
            className="form-input"
          />
          {newHoliday && (
            <span className="hijri-preview text-xs text-blue-600 mt-1 block">
              {t("common.hijriDate")}: {getHijriDate(newHoliday)}
            </span>
          )}
        </div>
        <button className="add-holiday-btn" onClick={addHoliday}>
          <IoAddOutline /> {t("common.add")}
        </button>
      </div>

      <div className="holidays-list p-4 flex flex-wrap gap-2">
        {holidays.length === 0 ? (
          <p className="text-gray-400 text-sm italic">
            {t("settings.noHolidays")}
          </p>
        ) : (
          holidays.map((holiday) => (
            <div key={holiday} className="holiday-tag">
              <div className="holiday-tag-info">
                <span className="holiday-date">{holiday}</span>
                <span className="holiday-hijri">{getHijriDate(holiday)}</span>
              </div>
              <button
                className="remove-holiday-btn"
                onClick={() => removeHoliday(holiday)}
              >
                <IoCloseOutline />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="profile-card-item save-section">
        <button
          className="form-btn form-btn-save w-full justify-center"
          onClick={saveHolidays}
        >
          <IoCheckmarkOutline /> {t("settings.saveHolidays")}
        </button>
      </div>
    </div>
  </div>
);
