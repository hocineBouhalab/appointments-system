import React, { useEffect } from "react";
import "./workers.css";
import { IoIosAdd } from "react-icons/io";
import { HiOutlineUsers } from "react-icons/hi2";
import { LiaCheckCircle } from "react-icons/lia";
import { LuBriefcase } from "react-icons/lu";
import { Search } from "lucide-react";
import WorkerCard from "./WorkerCard";
import useWorkersStore from "../../store/workersStore";
import useServiceStore from "../../store/serviceStore";
import useAuthStore from "../../store/useAuthStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

const Workers = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);

  const toggleWorkerModul = useWorkersStore((state) => state.toggleWorkerModul);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);
  const workers = useWorkersStore((state) => state.workers);
  const filterWorkers = useWorkersStore((state) => state.filterWorkers);
  const searchFilter = useWorkersStore((state) => state.searchFilter);
  const statusFilter = useWorkersStore((state) => state.statusFilter);
  const setFilters = useWorkersStore((state) => state.setFilters);

  const fetchService = useServiceStore((state) => state.fetchService);

  useEffect(() => {
    if (user) {
      fetchService();
      const unsub = fetchWorkers();
      return () => unsub && unsub();
    }
  }, [user, fetchWorkers, fetchService]);

  useEffect(() => {
    filterWorkers(searchFilter, statusFilter);
  }, [searchFilter, statusFilter, filterWorkers, workers]);

  const activeWorkers = workers.filter((w) => w.isActive === true);
  const totalSpecs = workers.reduce((sum, w) => sum + (w.specializations?.length || 0), 0);

  return (
    <div className="workers-page section">
      {/* Header */}
      <div className="head flex justify-between items-center" data-aos="fade-up">
        <div>
          <h1>{t('workers.title')}</h1>
          <p>{t('workers.subtitle')}</p>
        </div>
        <div className="Add-btn">
          <button
            onClick={() => toggleWorkerModul()}
            className="flex items-center justify-center w-auto min-w-10.5 lg:w-47.5 px-2 lg:px-0 cursor-pointer"
          >
            <IoIosAdd className="icn-add" />
            <span className="lg:inline">{t('workers.addWorker')}</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="workers-stats">
        <div className="worker-stat-card shadow-lg rounded-xl" data-aos="zoom-in">
          <div className="stat-head">
            <p>{t('workers.totalWorkers')}</p>
            <HiOutlineUsers className="text-2xl text-violet-600" />
          </div>
          <h1 className="text-violet-600">{workers.length}</h1>
        </div>
        <div className="worker-stat-card shadow-lg rounded-xl" data-aos="zoom-in">
          <div className="stat-head">
            <p>{t('services.active')}</p>
            <LiaCheckCircle className="text-2xl text-green-600" />
          </div>
          <h1 className="text-green-600">{activeWorkers.length}</h1>
        </div>
        <div className="worker-stat-card shadow-lg rounded-xl" data-aos="zoom-in">
          <div className="stat-head">
            <p>{t('workers.totalSpecializations')}</p>
            <LuBriefcase className="text-2xl text-cyan-500" />
          </div>
          <h1 className="text-cyan-500">{totalSpecs}</h1>
        </div>
      </div>

      {/* Filters */}
      <div className="workers-filter-bar">
        <div className="search-wrap relative">
          <Search
            size={17}
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${
              i18n.language?.startsWith('ar') ? "right-3" : "left-3"
            }`}
          />
          <input
            type="text"
            placeholder={t('workers.searchWorkers')}
            value={searchFilter}
            onChange={(e) => setFilters({ searchFilter: e.target.value })}
            className={`${i18n.language?.startsWith('ar') ? "pr-11 pl-4" : "pl-11 pr-4"}`}
          />
        </div>
        <ProSelect
          options={[
            { label: t('services.allStatus'), value: "All Status" },
            { label: t('services.active'), value: "Active" },
            { label: t('services.inactive'), value: "InActive" },
          ]}
          value={statusFilter}
          onChange={(val) => setFilters({ statusFilter: val })}
        />
      </div>

      {/* Worker Cards Grid */}
      <div className="workers-grid">
        <WorkerCard />
      </div>
    </div>
  );
};

export default Workers;
