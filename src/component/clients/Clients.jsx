import React, { useEffect } from "react";
import "./clients.css";
import { GoPeople } from "react-icons/go";
import { LuTrendingUp } from "react-icons/lu";
import ClientsCard from "./ClientForm";
import { CiSearch } from "react-icons/ci";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import ClientFilterBar from "./Search";
import useAppointmentsStore from "../../store/appointmentsStore";

const Clients = () => {
  const clients = useClientsStore((state) => state.clients);
  const totalRevenu = useAnalyticsStore((state) => state.totalRevenu);
  const total = useAnalyticsStore((state) => state.total);
  const user = useAuthStore((state) => state.user);
  const Appointments = useAppointmentsStore((state) => state.Appointments);
  

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (Appointments && user?.uid) {
      calcMonthlyAppointments(Appointments, user?.uid);
    } else {
      console.log("data still loading");
    }
  }, [Appointments]);


  useEffect(() => {
    if (user?.uid) {
      const unsub = totalRevenu(user.uid);
      return () => unsub && unsub();
    }
  }, [user?.uid]);

  return (
    <>
      <div className="clients section">
        <div className="clients-head head">
          <h1>Clients</h1>
          <p>Clients who have interacted with us</p>
        </div>
        <div className="clients-carts">
          <div className="cart-clients shadow-lg rounded-xl ">
            <div className="cart-head">
              <p>Total Clients</p>
              <GoPeople className="cart-total-icn cart-icn" />
            </div>
            <h1 className=" text-blue-600 ">{clients?.length}</h1>
          </div>
          <div className="cart-clients  shadow-lg rounded-xl ">
            <div className="cart-head">
              <p>Total Revenue</p>
              <LuTrendingUp className="cart-total-icn cart-icn" />
            </div>
            <h1 className=" text-blue-600 ">${total || 0}</h1>
          </div>
        </div>
        <div className="Search-Form shadow-md bg-white rounded-xl h-16 gap-12 my-4 flex items-center justify-between px-5 ">
          {/* <input
            type="text"
            placeholder="Search for Client"
            onChange={(e) => searchClients(e.target.value)}
            className="select-Form w-full h-10 pl-6 rounded-lg outline-none border border-blue-200 "
          />
          <select className="select-Form outline-none h-10 rounded-lg px-2 border border-blue-200 cursor-pointer ">
            <option value="">Name</option>
            <option value="">Hello</option>
            <option value="">Gerio</option>
          </select> */}
          <ClientFilterBar />
        </div>

        <ClientsCard />
      </div>
    </>
  );
};

export default Clients;
