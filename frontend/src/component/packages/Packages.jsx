import React, { useEffect } from "react";
import "./packages.css";
import { IoAddOutline } from "react-icons/io5";
import { LuPackage } from "react-icons/lu";
import { Search } from "lucide-react";
import usePackageStore from "../../store/packageStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import { useTranslation } from "react-i18next";
import PackageCard from "./PackageCard";
import PackageModal from "./PackageModal";

const Packages = () => {
  const { t, i18n } = useTranslation();
  
  const user = useAuthStore((state) => state.user);
  
  const fetchPackages = usePackageStore((state) => state.fetchPackages);
  const searchFilter = usePackageStore((state) => state.searchFilter);
  const setFilters = usePackageStore((state) => state.setFilters);
  const packageModul = usePackageStore((state) => state.packageModul);
  const TogglePackageModul = usePackageStore((state) => state.TogglePackageModul);
  const setEditingPackage = usePackageStore((state) => state.setEditingPackage);
  
  const fetchService = useServiceStore((state) => state.fetchService);

  useEffect(() => {
    if (user) {
      fetchPackages();
      fetchService(); // Need services for selecting in packages
    }
  }, [user, fetchPackages, fetchService]);

  const handleAddPackage = () => {
    setEditingPackage(null);
    TogglePackageModul();
  };

  return (
    <>
      <div className="packages-page">
        <div className="packages-container">
          {/* Header */}
          <div className="packages-header">
            <div className="packages-header-content">
              <div className="packages-icon">
                <LuPackage className="icon-lg" />
              </div>
              <div>
                <h1 className="app-page-title">{t('packages.title', 'Packages')}</h1>
                <p>{t('packages.subtitle', 'Manage your service packages and offers')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddPackage}
              className="btn-add-package"
            >
              <IoAddOutline /> {t('packages.addPackage', 'Add Package')}
            </button>
          </div>

          {/* Search */}
          <div className="packages-search-container">
            <div className="relative w-full max-w-md">
              <Search
                size={17}
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-mahj-muted ${
                  i18n.language?.startsWith('ar') ? "right-3" : "left-3"
                }`}
              />
              <input
                type="text"
                placeholder={t('packages.searchPackages', 'Search packages...')}
                value={searchFilter}
                onChange={(e) => setFilters({ searchFilter: e.target.value })}
                className={`packages-search-input ${
                  i18n.language?.startsWith('ar') ? "pr-10 pl-4" : "pl-10 pr-4"
                }`}
              />
            </div>
          </div>

          {/* Cards Grid */}
          <PackageCard />
        </div>
      </div>
      
      {packageModul && <PackageModal />}
    </>
  );
};

export default Packages;
