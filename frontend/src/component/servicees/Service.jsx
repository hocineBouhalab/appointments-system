import React, { useEffect, useMemo, useState } from "react";
import "./service.css";
import { IoIosAdd } from "react-icons/io";
import { IoCashOutline } from "react-icons/io5";
import { LuBriefcase } from "react-icons/lu";
import { LiaCheckCircle } from "react-icons/lia";
import { LuTrendingUp } from "react-icons/lu";
import { Search } from "lucide-react";
import ServiceCard from "./ServiceCard";
import useServiceStore from "../../store/serviceStore";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import ProSelect from "../ui/ProSelect";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { db } from "../../firebase";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import { APP_CONFIG } from "../../config";
import {
  SERVICE_CATALOG,
  normalizeCatalogKey,
} from "../../services/serviceCatalogSeed";

const Service = () => {
  const { t, i18n } = useTranslation();
  const toggleModul = useServiceStore((state) => state.ToggleService);
  const fetchCategory = useServiceStore((state) => state.fetchCategory);
  const fetchService = useServiceStore((state) => state.fetchService);
  const category = useServiceStore((state) => state.category);
  const filterServiceByCategoryStatus = useServiceStore(
    (state) => state.filterServiceByCategoryStatus,
  );
  const categoryFilter = useServiceStore((state) => state.categoryFilter);
  const statusFilter = useServiceStore((state) => state.statusFilter);
  const searchFilter = useServiceStore((state) => state.searchFilter);
  const setFilters = useServiceStore((state) => state.setFilters);

  const appointments = useAppointmentsStore(
    (state) => state.allDataForAnalytics,
  ); // ✅ استخدام كل البيانات للحسابات
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);

  const services = useServiceStore((state) => state.services);
  const total = useServiceStore((state) => state.total);
  const computeTotalServicesPrice = useServiceStore(
    (state) => state.computeTotalServicesPrice,
  );
  const avrPrice = useServiceStore((state) => state.avrPrice);
  const avgPriceServicesFN = useServiceStore((state) => state.avgPriceServices);

  const user = useAuthStore((state) => state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;

  const currency = useAnalyticsStore((state) => state.currency);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );
  const [isImportingCatalog, setIsImportingCatalog] = useState(false);

  useEffect(() => {
    if (appointments && businessUid) {
      calcMonthlyAppointments(appointments, businessUid);
    } else {
      console.info("data still loading");
    }
  }, [appointments, calcMonthlyAppointments, businessUid]);

  useEffect(() => {
    let unsubAppoint, unsubUser;
    if (businessUid) {
      unsubAppoint = fetchAppoint(businessUid);
      unsubUser = fetchTotalUser(businessUid);
    }
    const unsubCategory = fetchCategory();
    const unsubService = fetchService();
    return () => {
      unsubAppoint?.();
      unsubUser?.();
      unsubCategory?.();
      unsubService?.();
    };
  }, [businessUid, fetchAppoint, fetchTotalUser, fetchCategory, fetchService]);

  // ✅ حساب مجموع أسعار الخدمات محلياً بدل listener منفصل
  useEffect(() => {
    if (services?.length > 0) {
      computeTotalServicesPrice(services);
    }
  }, [services, computeTotalServicesPrice]);

  useEffect(() => {
    filterServiceByCategoryStatus(categoryFilter, statusFilter, searchFilter);
  }, [
    searchFilter,
    statusFilter,
    categoryFilter,
    filterServiceByCategoryStatus,
    services,
  ]);

  useEffect(() => {
    if (total > 0 && services?.length > 0) {
      avgPriceServicesFN(services);
    }
  }, [total, services, avgPriceServicesFN]);

  const servicesActive = services.filter((sr) => sr.isActive === true);
  const categoryOptions = useMemo(() => {
    const all = [{ label: t("services.allCategory"), value: "All Category" }];
    const mapped = (category || []).map((item) => ({
      label: item.categoryName,
      value: item.categoryName,
    }));
    return [...all, ...mapped];
  }, [category, t]);

  const handleExport = () => {
    if (!APP_CONFIG.ENABLE_TEMPLATE_TRANSFER) return;
    if (!user?.uid) {
      alert("You must be logged in to export.");
      return;
    }
    const dataToCopy = {
      categories: category.map((c) => ({
        categoryName: c.categoryName,
        color: c.color || "#3b82f6",
      })),
      services: services.map((s) => ({
        name: s.name || "",
        name_ar: s.name_ar || "",
        category: s.category || "",
        price: s.price || 0,
        description: s.description || "",
        description_ar: s.description_ar || "",
        isActive: s.isActive !== undefined ? s.isActive : true,
        duration: s.duration || 30,
        capacity: s.capacity || 1,
        allowParallel: s.allowParallel || false,
        useQuantitySelector: s.useQuantitySelector || false,
        quantityLabel: s.quantityLabel || "",
        quantityLabel_ar: s.quantityLabel_ar || "",
        minQuantity: s.minQuantity || 1,
        maxQuantity: s.maxQuantity || 10,
        hasRest: s.hasRest || false,
        restDuration: s.restDuration || 0,
        hasFixedSlots: s.hasFixedSlots || false,
        fixedSlots: s.fixedSlots || null,
        note: s.note || "",
      })),
    };
    localStorage.setItem("copied_services_data", JSON.stringify(dataToCopy));
    alert(
      "Export successful! The services from this account have been copied to cache. Please log out, log in to the destination account, and click Import.",
    );
  };

  const handleImport = async () => {
    if (!APP_CONFIG.ENABLE_TEMPLATE_TRANSFER) return;
    if (!user?.uid) {
      alert("You must be logged in to import.");
      return;
    }
    const savedData = localStorage.getItem("copied_services_data");
    if (!savedData) {
      alert(
        "No copied data found in local storage. Please log in to the source account and copy first.",
      );
      return;
    }
    const data = JSON.parse(savedData);
    const date = new Date().toISOString();

    try {
      const catCollection = collection(db, "category");
      const srvCollection = collection(db, "services");

      // 1. Upload Categories
      for (const cat of data.categories) {
        const catExists = category.some(
          (c) => c.categoryName === cat.categoryName,
        );
        if (!catExists) {
          await addDoc(catCollection, {
            ...cat,
            createdAt: date,
            uid: user.uid,
          });
        }
      }

      // 2. Upload Services
      let count = 0;
      for (const srv of data.services) {
        const srvExists = services.some(
          (s) => s.name_ar === srv.name_ar && s.category === srv.category,
        );
        if (!srvExists) {
          await addDoc(srvCollection, {
            ...srv,
            lastUse: "",
            totalBookingCount: 0,
            totalBookingPrice: 0,
            createdAt: date,
            uid: user.uid,
          });
          count++;
        }
      }

      localStorage.removeItem("copied_services_data");
      alert(`Import complete! ${count} services imported successfully.`);
      window.location.reload();
    } catch (err) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const handleSeedCatalog = async () => {
    if (!user?.uid) {
      alert("You must be logged in first.");
      return;
    }

    if (!businessUid) {
      alert(
        "Your account is not linked to a valid business profile. Please log in with the business owner account.",
      );
      return;
    }

    const confirmed = window.confirm(
      "This will add the service catalog from the uploaded price list if it is missing. Existing items will be kept. Continue?",
    );

    if (!confirmed) return;

    setIsImportingCatalog(true);
    const date = new Date().toISOString();

    try {
      const categorySnap = await getDocs(
        query(collection(db, "category"), where("uid", "==", businessUid)),
      );
      const servicesSnap = await getDocs(
        query(collection(db, "services"), where("uid", "==", businessUid)),
      );

      const categoryKeys = new Set(
        categorySnap.docs.map((docSnap) =>
          normalizeCatalogKey(docSnap.data().categoryName || ""),
        ),
      );

      const serviceKeys = new Set(
        servicesSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          return normalizeCatalogKey(
            `${data.name_ar || data.name || ""}|${data.category || ""}`,
          );
        }),
      );

      let createdCategories = 0;
      let createdServices = 0;

      for (const catalogItem of SERVICE_CATALOG) {
        const categoryKey = normalizeCatalogKey(catalogItem.category || "");
        if (!categoryKey || categoryKeys.has(categoryKey)) continue;

        await addDoc(collection(db, "category"), {
          categoryName: catalogItem.category,
          color: catalogItem.color || "#3b82f6",
          createdAt: date,
          uid: businessUid,
        });

        categoryKeys.add(categoryKey);
        createdCategories += 1;
      }

      for (const serviceItem of SERVICE_CATALOG) {
        const serviceKey = normalizeCatalogKey(
          `${serviceItem.name_ar || serviceItem.name}|${serviceItem.category}`,
        );
        if (!serviceKey || serviceKeys.has(serviceKey)) continue;

        await addDoc(collection(db, "services"), {
          ...serviceItem,
          lastUse: "",
          totalBookingCount: 0,
          totalBookingPrice: 0,
          createdAt: date,
          uid: businessUid,
        });

        serviceKeys.add(serviceKey);
        createdServices += 1;
      }

      // After adding services, create packages from the "Special Offers" definitions
      try {
        const pkgCollection = collection(db, "packages");
        const existingPkgsSnap = await getDocs(
          query(pkgCollection, where("uid", "==", businessUid)),
        );
        const existingPkgKeys = new Set(
          existingPkgsSnap.docs.map((d) =>
            normalizeCatalogKey(d.data().name_ar || d.data().name || ""),
          ),
        );

        // re-fetch services to get their document ids
        const servicesSnapAfter = await getDocs(
          query(collection(db, "services"), where("uid", "==", businessUid)),
        );
        const servicesByNameAr = new Map();
        servicesSnapAfter.docs.forEach((d) => {
          const data = d.data();
          const key = normalizeCatalogKey(data.name_ar || data.name || "");
          servicesByNameAr.set(key, { id: d.id, ...data });
        });

        const packageDefs = [
          {
            name: "Hair + Beard + Face Massage + Wash + Blow Dry",
            name_ar: "شعر + لحية + مسك + غسيل + سشوار",
            packagePrice: 150,
            components_ar: [
              "قص الشعر",
              "حلاقة اللحية",
              "مسك الوجه",
              "غسيل الشعر",
              "سشوار",
            ],
            description: "",
            description_ar: "",
          },
          {
            name: "Haircut + Wash + Nose Cleaning",
            name_ar: "حلاقة الشعر + غسيل + تنظيف/لصقة الأنف",
            packagePrice: 50,
            components_ar: ["قص الشعر", "غسيل الشعر", "شمع الأنف"],
            description: "",
            description_ar: "",
          },
          {
            name: "Full Face Wax",
            name_ar: "الوجه كامل بالشمع",
            packagePrice: 50,
            components_ar: ["الوجه كامل بالشمع"],
            description: "",
            description_ar: "",
          },
        ];

        let createdPackages = 0;

        for (const pkgDef of packageDefs) {
          const pkgKey = normalizeCatalogKey(
            pkgDef.name_ar || pkgDef.name || "",
          );
          if (!pkgKey || existingPkgKeys.has(pkgKey)) continue;

          const selectedServices = [];
          let totalOriginalPrice = 0;
          let totalDuration = 0;

          for (const compAr of pkgDef.components_ar) {
            const svc = servicesByNameAr.get(normalizeCatalogKey(compAr));
            if (svc) {
              selectedServices.push({
                id: svc.id,
                name: svc.name || svc.name_en || "",
                name_ar: svc.name_ar || svc.name || "",
                price: svc.price || 0,
                duration: svc.duration || 30,
                restDuration: svc.restDuration || 0,
                hasRest: svc.hasRest || false,
                allowParallel: svc.allowParallel || false,
                capacity: svc.capacity || 1,
                capacityByDay: svc.capacityByDay || null,
                hasFixedSlots: svc.hasFixedSlots || false,
                fixedSlots: svc.fixedSlots || null,
              });
              totalOriginalPrice += parseFloat(svc.price || 0);
              totalDuration += parseInt(svc.duration || 0);
            }
          }

          // create package even if some services were not found; packages can contain what exists
          const packageDoc = {
            name: pkgDef.name,
            name_ar: pkgDef.name_ar,
            description: pkgDef.description || "",
            description_ar: pkgDef.description_ar || "",
            packagePrice: parseFloat(pkgDef.packagePrice || 0),
            totalOriginalPrice,
            totalDuration,
            services: selectedServices,
            isActive: true,
            createdAt: date,
            uid: businessUid,
          };

          await addDoc(pkgCollection, packageDoc);
          createdPackages += 1;
          existingPkgKeys.add(pkgKey);
        }

        if (createdPackages > 0) {
          alert(`Added ${createdPackages} packages from Special Offers.`);
        }
      } catch (pkgErr) {
        console.error("Failed to create packages from catalog", pkgErr);
      }

      alert(
        `Service catalog imported successfully. Added ${createdCategories} categories and ${createdServices} services.`,
      );
    } catch (error) {
      console.error("Failed to import service catalog", error);
      const message = error?.message?.includes("permission")
        ? "Permission denied: this account cannot write to the selected business. Please log in with the business owner account."
        : "Failed to import the service catalog. Please review the console and try again.";
      alert(message);
    } finally {
      setIsImportingCatalog(false);
    }
  };

  return (
    <>
      <div className="service section">
        <div className="service-head head" data-aos="fade-up">
          <div className="service-title">
            <h1>{t("services.title")}</h1>
            <p>{t("services.subtitle")}</p>
          </div>
          <div className="flex gap-2">
            {APP_CONFIG.ENABLE_TEMPLATE_TRANSFER && user?.uid && (
              <button
                onClick={handleExport}
                className="service-add-btn flex items-center justify-center w-auto px-4 cursor-pointer bg-amber-600 hover:bg-amber-700 text-white"
              >
                <span className="lg:inline">Export Services</span>
              </button>
            )}
            {APP_CONFIG.ENABLE_TEMPLATE_TRANSFER &&
              user?.uid &&
              localStorage.getItem("copied_services_data") && (
                <button
                  onClick={handleImport}
                  className="service-add-btn flex items-center justify-center w-auto px-4 cursor-pointer bg-green-600 hover:bg-green-700 text-white"
                >
                  <span className="lg:inline">Import Services</span>
                </button>
              )}
            {APP_CONFIG.ENABLE_PRICE_LIST_SEED && (
              <button
                type="button"
                onClick={handleSeedCatalog}
                disabled={isImportingCatalog}
                className="service-add-btn flex items-center justify-center w-auto px-4 cursor-pointer bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="lg:inline">
                  {isImportingCatalog ? "Adding..." : "Add Price List"}
                </span>
              </button>
            )}
            <button
              onClick={() => toggleModul()}
              className="service-add-btn flex items-center justify-center w-auto min-w-10.5 lg:w-47.5 px-2 lg:px-0 cursor-pointer"
            >
              <IoIosAdd className="icn-add" />
              <span className="lg:inline">{t("services.addService")}</span>
            </button>
          </div>
        </div>
        <div className="service-carts">
          <div
            className="cart-service service-stat-card shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>{t("services.totalServices")}</p>
              <LuBriefcase className="cart-icn text-blue-600" />
            </div>
            <h1 className="text-blue-600">{services?.length || 0}</h1>
          </div>
          <div
            className="cart-service service-stat-card shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>{t("services.active")}</p>
              <LiaCheckCircle className="cart-icn text-lg text-green-600" />
            </div>
            <h1 className="text-green-600">{servicesActive?.length || 0}</h1>
          </div>
          <div
            className="cart-service service-stat-card shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>{t("services.totalBookings")}</p>
              <LuTrendingUp className="cart-icn text-cyan-500" />
            </div>
            <h1 className="text-cyan-500">{appointments?.length || 0}</h1>
          </div>
          <div
            className="cart-service service-stat-card shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>{t("services.avgPrice")}</p>
              <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-400 font-black text-lg shadow-sm border border-orange-100">
                {getCurrencySymbol(currency)}
              </div>
            </div>
            <h1 className="text-orange-400">
              {formatMoney(avrPrice || 0, currency, i18n.language)}
            </h1>
          </div>
        </div>
        <div className="service-filter-bar my-5">
          <div className="service-filter-input-wrap relative">
            <Search
              size={17}
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${
                i18n.language?.startsWith("ar") ? "right-3" : "left-3"
              }`}
            />
            <input
              type="text"
              placeholder={t("services.searchServices")}
              value={searchFilter}
              onChange={(e) => setFilters({ searchFilter: e.target.value })}
              className={`service-search-input w-full ${
                i18n.language?.startsWith("ar") ? "pr-10 pl-4" : "pl-10 pr-4"
              }`}
            />
          </div>
          <div className="service-selects">
            <ProSelect
              options={categoryOptions}
              value={categoryFilter}
              onChange={(val) => setFilters({ categoryFilter: val })}
            />
            <ProSelect
              options={[
                { label: t("services.allStatus"), value: "All Status" },
                { label: t("services.active"), value: "Active" },
                { label: t("services.inactive"), value: "InActive" },
              ]}
              value={statusFilter}
              onChange={(val) => setFilters({ statusFilter: val })}
            />
          </div>
        </div>
        <div className="services-cards grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <ServiceCard />
        </div>
      </div>
    </>
  );
};

export default Service;
