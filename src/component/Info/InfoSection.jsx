import React, { useEffect, useState } from "react";
import "./info.css";
import Swal from "sweetalert2";
import { LuCalendar } from "react-icons/lu";
import { FaArrowTrendUp } from "react-icons/fa6";
import { GoPeople } from "react-icons/go";
import { FaDollarSign } from "react-icons/fa6";
import { MdAccessTime } from "react-icons/md";
import { IoCallOutline } from "react-icons/io5";
import { BsThreeDots } from "react-icons/bs";
import useAppointmentsStore from "../../store/appointmentsStore";
import useClientsStore from "../../store/clientsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import useAnalyticsStore from "../../store/analyticsStore";

const InfoSection = () => {
  const toggle = useAppointmentsStore((state) => state.togglemodul);

  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const data = useAppointmentsStore((state) => state.Appointments);
  const data2 = useAppointmentsStore((state) => state.filteredData);
  const user = useAuthStore((state) => state.user);

  const confermBtn = useAppointmentsStore((state) => state.confermBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const clients = useClientsStore((state) => state.clients);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const filterByStatus = useAppointmentsStore((state) => state.filterByStatus);

  const sortData = [...data2].sort((a, b) => {
    return new Date(b.date) - new Date(a.date);
  });
  const confirmeLength = data.filter((item) => item.status === "confirmed");
  const pendingLength = data.filter((item) => item.status === "pending");

  const calcNewClients = useClientsStore((state) => state.calcNewClients);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const calcGrouth = useAnalyticsStore((state) => state.calcGrouth);
  const grouthPercent = useAnalyticsStore((state) => state.grouthPercent);

  const deletAppointment = useAppointmentsStore(
    (state) => state.deletAppointment,
  );

  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();

  const totalRevenu = useAnalyticsStore((state) => state.totalRevenu);
  const total = useAnalyticsStore((state) => state.total);
  const userData = useAnalyticsStore((state) => state.userData);
  const updateTotal = useAnalyticsStore((state) => state.updateTotal);
  const monthlyRevenu = useAnalyticsStore((state) => state.chartReport);
  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );
  const grouthMonthPercent = useAnalyticsStore(
    (state) => state.grouthMonthPercent,
  );
  const calcAppointmentsGrouth = useAnalyticsStore(
    (state) => state.calcAppointmentsGrouth,
  );
  let Revenu = monthlyRevenu(month , data)

  useEffect(() => {
    const sendMonthlyRevenu = async () => {
      const Revenu = monthlyRevenu(month, data); 
      console.log(Revenu);
           
      const monthlyKey = `${year}-${month}`;
      if (monthlyKey && Revenu || Revenu === 0) {
        await updateTotal(monthlyKey, Revenu, user.uid);
        return;
      }
    };
    sendMonthlyRevenu();
  }, [Revenu ,total, data]);

  useEffect(() => {
    if (user?.uid && total !== undefined) {
      const unsub = fetchTotalUser(user.uid);
      return () => unsub && unsub();
    }
  }, [user?.uid, total , data , clients]);

  useEffect(() => {
    if (data && user?.uid) {
      calcMonthlyAppointments(data, user?.uid);
    } else {
      console.log("data still loading");
    }
  }, [data]);

  useEffect(() => {
    if (data && user?.uid && userData.length > 0) {
      calcGrouth(data);
      console.log(data);
      
      calcAppointmentsGrouth(data);
    } else {
      console.log("data still loading");
    }
  }, [data, user?.uid , userData]);

  useEffect(() => {
    if (user?.uid) {
      const unsubTrigger = trigger(user.uid);
      const unsubfetchClient = fetchClient(user.uid);
      const unsubTotalRevenu = totalRevenu(user.uid);
      return () => {
        unsubTrigger && unsubTrigger();
        unsubfetchClient && unsubfetchClient();
        unsubTotalRevenu && unsubTotalRevenu();
      };
    }
  }, [user?.uid]);

  const [color, setcolor] = useState("all");
  const [openMenuId, setOpenMenuId] = useState(null);

  const editeBookingServiceConfirme = useServiceStore(
    (state) => state.editeBookingServiceConfirme,
  );
  const editeBookingServiceCancel = useServiceStore(
    (state) => state.editeBookingServiceCancel,
  );

  const handleConfirm = async (id, name, price, serviceId) => {
    const res = await confermBtn(id, {
      id: id,
      type: "confirmed",
      title: "New Confirmed Appointment",
      clientName: name,
      amount: price,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      uid: user.uid,
    });
    const sendBookingDataServcie = await editeBookingServiceConfirme(
      serviceId,
      price,
    );
  };

  const handleCancel = async (id, name, price, serviceId) => {
    const res = await cancelBtn(id, {
      id: id,
      type: "cancelled",
      title: "New Cancelled Appointment ",
      clientName: name,
      amount: price,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      uid: user.uid,
    });
    const sendBookingDataServcie = await editeBookingServiceCancel(
      serviceId,
      price,
    );
  };

  return (
    <>
      <div className="info" data-aos="fade-up">
        <div className="info-head" data-aos="fade-up">
          <div className="welcome" data-aos="fade-right">
            <h1>Welcome back, {user.displayName} 👋</h1>
            <p>Here's your activity summary for today</p>
          </div>
          <div className="carts">
            <div
              className="card shadow-lg "
              data-aos="zoom-in"
              data-aos-delay="0"
            >
              <div className="card-info">
                <h4>Total Appointments</h4>
                <h1> {data?.length || 0} </h1>
                <p>{grouthMonthPercent}% from last month</p>
              </div>
              <LuCalendar className="icn-calen" />
            </div>
            <div
              className="card shadow-lg"
              data-aos="zoom-in"
              data-aos-delay="100"
            >
              <div className="card-info">
                <h4>Confirmed</h4>
                <h1>{confirmeLength?.length || 0}</h1>
                <h3 className="text-gray-500 font-medium text-sm ">
                  {pendingLength?.length || 0} Pending
                </h3>
              </div>
              <FaArrowTrendUp className="icn-calen" />
            </div>
            <div
              className="card shadow-lg "
              data-aos="zoom-in"
              data-aos-delay="200"
            >
              <div className="card-info">
                <h4>Clients</h4>
                <h1>{clients?.length || 0}</h1>
                <p>
                  +{calcNewClients(clients) || 0} New{" "}
                  {calcNewClients(clients) === 1 ? "Client" : "Clients"} this
                  day
                </p>
              </div>
              <GoPeople className="icn-calen" />
            </div>
            <div
              className="card shadow-lg"
              data-aos="zoom-in"
              data-aos-delay="300"
            >
              <div className="card-info">
                <h4>Revenue</h4>
                <h1>${total ? total.toLocaleString() : 0}</h1>
                <p>+{grouthPercent}% growth from last month</p>
              </div>
              <FaDollarSign className="icn-calen" />
            </div>
          </div>
        </div>
        <div className="info-body" data-aos="fade-up">
          <div className="info-body-head">
            <h1>Upcoming Appointments</h1>
            <div className="category-status">
              <button
                onClick={() => {
                  setcolor("all");
                  trigger(user.uid);
                }}
                className={`${color === "all" && "all"}`}
              >
                All
              </button>
              <button
                onClick={() => {
                  setcolor("confirmed");
                  filterByStatus("confirmed");
                }}
                className={`${color === "confirmed" && "confirmed"}`}
              >
                Confirmed
              </button>
              <button
                onClick={() => {
                  setcolor("pending");
                  filterByStatus("pending");
                }}
                className={`${color === "pending" && "pending"}`}
              >
                Pending
              </button>
              <button
                onClick={() => {
                  setcolor("cancelled");
                  filterByStatus("cancelled");
                }}
                className={`${color === "cancelled" && "cancelled"}`}
              >
                Cancelled
              </button>
            </div>
          </div>
          <div className="appointments-dashboard">
            {sortData &&
              sortData.map((doc) => (
                <div
                  className="appointment-dashboard hover:shadow-lg transition-all duration-300 "
                  key={doc.id}
                >
                  <div className="name-logo">
                    <div className="h-10 w-10 rounded-full bg-[#D1EAFB] flex items-center justify-center text-[#3A63EB] text-sm font-semibold shadow-sm">
                      {doc.name ? doc.name.slice(0, 2).toUpperCase() : "??"}
                    </div>
                    <div className="name">
                      <h2> {doc.name} </h2>
                      <h3>
                        {doc.service.charAt(0).toUpperCase() +
                          doc.service.slice(1)}
                      </h3>
                    </div>
                  </div>
                  <div className="time-date min-w-36 info-appionetment">
                    <MdAccessTime />
                    <div className="time">
                      {doc.time} | {doc.date}
                    </div>
                  </div>
                  <div className="phone min-w-20 info-appionetment">
                    <IoCallOutline className=" w-3.5 " />
                    <h3> {doc.number} </h3>
                  </div>
                  <div className="price font-semibold ">
                    <h1>${doc.price}</h1>
                  </div>
                  <div className="status ">
                    <span className={`${doc.status}`}>{doc.status}</span>
                  </div>
                  <div className="edite">
                    <button
                      type="button"
                      className="edite-btn"
                      onClick={() =>
                        setOpenMenuId(openMenuId === doc.id ? null : doc.id)
                      }
                    >
                      <BsThreeDots />
                    </button>
                    {openMenuId === doc.id && (
                      <div className="edite-menu">
                        <button
                          type="button"
                          className={`edite-item cursor-pointer transition-all ${doc.status === "confirmed" ? "hidden" : ""} `}
                          onClick={() => {
                            handleConfirm(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.serviceId,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          Confirme
                        </button>
                        <button
                          type="button"
                          className={`edite-item cursor-pointer transition-all ${doc.status === "cancelled" ? "hidden" : ""} `}
                          onClick={() => {
                            handleCancel(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.serviceId,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="edite-item cursor-pointer text-red-600 hover:bg-red-50 transition-all"
                          onClick={() => {
                            setOpenMenuId(null);
                            Swal.fire({
                              title: "Are you sure?",
                              text: "You won't be able to revert this appointment!",
                              icon: "warning",
                              showCancelButton: true,
                              confirmButtonColor: "#3085d6",
                              cancelButtonColor: "#d33",
                              confirmButtonText: "Yes, delete it!",
                              cancelButtonText: "No, keep it",
                              customClass: {
                                popup: "rounded-xl",
                                confirmButton: "rounded-lg",
                                cancelButton: "rounded-lg",
                              },
                            }).then((result) => {
                              if (result.isConfirmed) {
                                deletAppointment(doc.id , doc.serviceId , doc.price);
                                Swal.fire({
                                  title: "Deleted!",
                                  text: "The appointment has been removed.",
                                  icon: "success",
                                  timer: 1500,
                                  showConfirmButton: false,
                                });
                              }
                            });
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            {sortData.length === 0 && (
              <div
                className="flex flex-col items-center justify-center py-12 px-4 text-center bg-gray-50/50 rounded-xl border-2 border-dashed border-gray-200"
                data-aos="zoom-in"
              >
                <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                  <LuCalendar className="text-4xl text-blue-500 opacity-20" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">
                  No Appointments Found
                </h2>
                <p className="text-gray-500 max-w-xs mx-auto mb-6">
                  This space is looking a bit empty. Start by adding a new
                  appointment to fill it!
                </p>
                <button
                  onClick={() => toggle()}
                  className="bg-blue-600 hover:bg-blue-700 cursor-pointer text-white px-6 py-2 rounded-lg font-medium transition-all shadow-md active:scale-95"
                >
                  + Schedule Now
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default InfoSection;
