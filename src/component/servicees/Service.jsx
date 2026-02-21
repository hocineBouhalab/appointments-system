import React, { useEffect, useState } from "react";
import "./service.css";
import { IoIosAdd } from "react-icons/io";
import { FaDollarSign } from "react-icons/fa6";
import { LuBriefcase } from "react-icons/lu";
import { LiaCheckCircle } from "react-icons/lia";
import { LuTrendingUp } from "react-icons/lu";
import ServiceCard from "./ServiceCard";
import useServiceStore from "../../store/serviceStore";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";

const Service = () => {
  const toggleModul = useServiceStore((state) => state.ToggleService);
  const fetchCategory = useServiceStore((state) => state.fetchCategory);
  const fetchService = useServiceStore((state) => state.fetchService);
  const category = useServiceStore((state) => state.category);
  const filterServiceByCategoryStatus = useServiceStore(
    (state) => state.filterServiceByCategoryStatus,
  );
  const [searchFilter, setSearchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const appointments = useAppointmentsStore((state) => state.Appointments);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);

  const services = useServiceStore((state) => state.services);
  const total = useServiceStore((state) => state.total);
  const totalServicesActiveFN = useServiceStore(
    (state) => state.totalServicesActive,
  );
  const avrPrice = useServiceStore((state) => state.avrPrice);
  const avgPriceServicesFN = useServiceStore((state) => state.avgPriceServices);

  const user = useAuthStore((state) => state.user);

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (appointments && user?.uid) {
      calcMonthlyAppointments(appointments, user?.uid);
    } else {
      console.log("data still loading");
    }
  }, [appointments]);

  useEffect(() => {
    if (user) {
      fetchAppoint(user.uid);
    }
    fetchCategory();
    fetchService();
    totalServicesActiveFN();
  }, []);

  useEffect(() => {
    filterServiceByCategoryStatus(categoryFilter, statusFilter, searchFilter);
  }, [searchFilter, statusFilter, categoryFilter]);

  useEffect(() => {
    if (total > 0 && services?.length > 0) {
      avgPriceServicesFN(services);
    }
  }, [total, services]);

  const servicesActive = services.filter((sr) => sr.isActive === true);

  return (
    <>
      <div className="service section">
        <div className="service-head head" data-aos="fade-up">
          <div className="service-title">
            <h1>Services</h1>
            <p>Manage your service offerings and pricing</p>
          </div>
          <button
            onClick={() => toggleModul()}
            className="flex items-center justify-center w-auto min-w-10.5 lg:w-47.5 px-2 lg:px-0"
          >
            <IoIosAdd className="icn-add" />
            <span className="lg:inline">Add Service</span>
          </button>
        </div>
        <div className="service-carts">
          <div
            className="cart-service shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>Total Services</p>
              <LuBriefcase className="cart-icn text-blue-600" />
            </div>
            <h1 className="text-blue-600">{services?.length || 0}</h1>
          </div>
          <div
            className="cart-service shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>Active</p>
              <LiaCheckCircle className="cart-icn text-lg text-green-600" />
            </div>
            <h1 className="text-green-600">{servicesActive?.length || 0}</h1>
          </div>
          <div
            className="cart-service shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>Total Bookings</p>
              <LuTrendingUp className="cart-icn text-cyan-500" />
            </div>
            <h1 className="text-cyan-500">{appointments?.length || 0}</h1>
          </div>
          <div
            className="cart-service shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-service">
              <p>Avg. Price</p>
              <FaDollarSign className="cart-icn text-orange-400" />
            </div>
            <h1 className="text-orange-400">{avrPrice}</h1>
          </div>
        </div>
        <div className="Search-Form shadow-md bg-white rounded-xl h-16 gap-12 my-4 flex items-center justify-between px-5 ">
          <input
            type="text"
            placeholder="Search for Services..."
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full h-10 pl-6 rounded-lg outline-none border border-blue-200 "
          />
          <div className="flex gap-2.5 ">
            <select
              className=" selectService outline-none h-10 rounded-lg px-2 cursor-pointer border border-gray-300 "
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option>All Category</option>
              {category &&
                category.map((c) => (
                  <option key={c.id} value={c.categoryName}>
                    {c.categoryName}
                  </option>
                ))}
              {category.length === 0 && (
                <option disabled selected>
                  no category
                </option>
              )}
            </select>
            <select
              className=" selectService outline-none h-10 rounded-lg px-2 cursor-pointer border border-gray-300 "
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All Status">All Status</option>
              <option value="Active">Active</option>
              <option value="InActive">InActive</option>
            </select>
          </div>
        </div>
        <div className="services-cards flex justify-center flex-wrap gap-5 ">
          <ServiceCard />
        </div>
      </div>
    </>
  );
};

export default Service;
