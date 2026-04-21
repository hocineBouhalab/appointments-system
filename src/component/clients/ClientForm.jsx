import React, { useEffect, useState } from "react";
import {
  HiDotsHorizontal,
  HiOutlineMail,
  HiOutlinePhone,
} from "react-icons/hi";
import "./clients.css";
import useClientsStore from "../../store/clientsStore";
import { HiOutlineUserGroup } from "react-icons/hi";
import useAuthStore from "../../store/useAuthStore";
import Swal from "sweetalert2";
import { Link } from "react-router-dom";
import useAnalyticsStore from "../../store/analyticsStore";
import { getCurrencySymbol } from "../../services/currencyUtils";

const ClientsCard = () => {
  const [showMenu, setShowMenu] = useState(null);
  const user = useAuthStore((state) => state.user);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const deleteClient = useClientsStore((state) => state.deleteClient);
  const filteredClients = useClientsStore((state) => state.filteredClients);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currencySymbol = getCurrencySymbol(userData?.currency);

  const formatDate = (value) => {
    if (!value) return "N/A";
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return "N/A";
    return parsedDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  useEffect(() => {
    if (user?.uid) {
      const unsub = fetchClient(user.uid);
      return () => unsub && unsub();
    }
  }, [fetchClient, user?.uid]);

  return (
    <>
      <div className="clients-form ">
        {filteredClients?.length > 0 ? (
          filteredClients.map((client) => (
            <div
              key={client.id}
              className="cart-client-form bg-white rounded-2xl p-4 border border-slate-100 shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.03] w-full sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)] xl:max-w-[320px]"
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-linear-to-br  from-blue-700 to-blue-400 flex items-center bg-l justify-center text-white font-bold text-sm shrink-0">
                    {(client.name || "NA").toUpperCase().slice(0, 2)}
                  </div>
                  <div className="overflow-hidden">
                    <h3 className="text-[16px] font-bold text-slate-800 truncate leading-tight">
                      {client.name || "Unknown Client"}
                    </h3>
                    <p className="text-[12px] text-slate-400 font-medium">
                      Joined {formatDate(client.joinedAt)}
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <button
                    onClick={() => {
                      setShowMenu(showMenu === client.id ? null : client.id);
                    }}
                    className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer "
                  >
                    <HiDotsHorizontal size={18} />
                  </button>

                  {showMenu === client.id && (
                    <div className="absolute right-0 mt-1 w-28 bg-white rounded-xl shadow-xl border border-slate-50 z-50 py-1 overflow-hidden">
                      <Link to={`/client/${client.id}`} className="w-full text-left px-3 py-2 text-[13px] cursor-pointer font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                        View history
                      </Link>
                      <button
                        className="w-full text-left px-3 py-2 text-[13px] cursor-pointer font-semibold text-red-500 hover:bg-red-50 transition-colors"
                        onClick={() => {
                          setShowMenu(null);
                          Swal.fire({
                            title: "Are you sure?",
                            text: "You won't be able to restore this client.",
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
                              deleteClient(client.id);
                              Swal.fire({
                                title: "Deleted!",
                                text: "The client has been removed.",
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

              <div className="space-y-1.5 mb-4 border-b border-slate-50 pb-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <HiOutlineMail size={14} className="text-slate-400" />
                  <span className="text-[14px] truncate">{client.email || "No email yet"}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-500">
                  <HiOutlinePhone size={14} className="text-slate-400" />
                  <span className="text-[14px] font-medium">
                    {client.number || "N/A"}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center text-center">
                <div>
                  <p className="text-[15px] font-bold text-slate-800 leading-none">
                    {client.appointments?.length || 0}
                  </p>
                  <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                    Appts
                  </p>
                </div>
                <div>
                  <p className="text-[15px] font-bold text-cyan-500 leading-none">
                    {currencySymbol}{(client.totalSpent || 0).toLocaleString()}
                  </p>
                  <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                    Total
                  </p>
                </div>
                <div>
                  <p className="text-[15px] font-bold text-slate-800 leading-none">
                    {formatDate(client.lastVisit)}
                  </p>
                  <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                    Last Visit
                  </p>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center bg-slate-50/50 rounded-3xl border-2 border-dashed border-slate-200">
            <div className="w-20 h-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-6 shadow-sm">
              <HiOutlineUserGroup className="w-10 h-10" />
            </div>

            <h3 className="text-2xl font-bold text-slate-800 mb-2">
              No clients found yet
            </h3>
            <p className="text-slate-500 max-w-sm mx-auto mb-8 font-medium">
              Your client list is currently empty. Start growing your business
              by adding Appointments Add your first client today.
            </p>
          </div>
        )}
      </div>
    </>
  );
};

export default ClientsCard;
