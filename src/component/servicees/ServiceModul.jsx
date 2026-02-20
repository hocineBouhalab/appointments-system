import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { X, DollarSign, Tag, FileText, LayoutGrid } from "lucide-react";
import useServiceStore from "../../store/serviceStore";
import useAuthStore from "../../store/useAuthStore";
import { IoIosAddCircleOutline } from "react-icons/io";

const ServiceModal = () => {
  const ToggleService = useServiceStore((state) => state.ToggleService);
  const addService = useServiceStore((state) => state.addService);
  const user = useAuthStore((state) => state.user);
  const fetchCategory = useServiceStore((state) => state.fetchCategory);
  const category = useServiceStore((state) => state.category);
  const date = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const generateProColor = () => {
    return `hsl(${Math.floor(Math.random() * 360)}, 70%, 60%)`;
  };

  const [service, setService] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    isActive: false,
    lastUse: "",
    totalBookingCount: 0,
    totalBookingPrice: 0,
    color: generateProColor(),
  });

  const [categoryModul, setCategoryModul] = useState(false);
  const [addCategory, setAddCategory] = useState({
    categoryName: "",
  });

  const addCategoryNameFn = useServiceStore((state) => state.addCategory);

  const handelAddCategoryName = async (e) => {
    e.preventDefault();
    if (addCategory.categoryName.trim()) await addCategoryNameFn(addCategory);
    setAddCategory({
      categoryName: "",
    });

    setCategoryModul(false);
  };

  const handelSubmit = async (e) => {
    e.preventDefault();
    if (service) {
      console.log(service);

      await addService(service, {
        title: "New Service Added",
        clientName: service.name,
        amount: service.price,
        time: date,
        icon: "👤",
        uid: user?.uid,
        type: "service",
      });

      setService({
        name: "",
        category: "",
        price: "",
        description: "",
        isActive: false,
        lastUse: "",
        totalBookingCount: 0,
        totalBookingPrice: 0,
      });
      ToggleService();
    }
  };

  useEffect(() => {
    fetchCategory();
  }, []);

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      {/* Container */}
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        {/* Header - Blue & White Theme */}
        <div className="flex items-center justify-between p-6 border-b border-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <LayoutGrid size={20} className="text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">
              Add New Service
            </h2>
          </div>
          <button
            onClick={ToggleService}
            className="p-2 hover:bg-slate-50 rounded-full transition-colors group"
          >
            <X
              size={20}
              className="text-slate-400 cursor-pointer group-hover:text-slate-600"
            />
          </button>
        </div>

        {/* Body */}
        <form className="p-6 space-y-5" onSubmit={handelSubmit}>
          {/* Service Title */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Service Name
            </label>
            <input
              required
              type="text"
              placeholder="Example: User interface design"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-slate-800"
              onChange={(e) =>
                setService({
                  ...service,
                  name: e.target.value.toLowerCase().trim(),
                })
              }
            />
          </div>

          {/* Row: Category & Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Category - استبدال الوقت بالتصنيف كما طلبت */}
            <div>
              <div className="head-category flex justify-between align-middle ">
                <label className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <Tag size={16} className="text-blue-600" /> Category
                </label>
                {category?.length > 0 && (
                  <button
                    onClick={() => setCategoryModul(!categoryModul)}
                    className="text-xl text-blue-600 cursor-pointer "
                  >
                    <IoIosAddCircleOutline />
                  </button>
                )}
              </div>
              <div
                className={`relative flex justify-between ${category?.length === 0 ? "top-2" : ""}  `}
              >
                {category?.length === 0 && (
                  <button
                    type="button"
                    className="add-category"
                    onClick={() => setCategoryModul(!categoryModul)}
                  >
                    <IoIosAddCircleOutline className=" text-lg " /> Add Category
                  </button>
                )}
                {category?.length > 0 && (
                  <select
                    required
                    onChange={(e) =>
                      setService({
                        ...service,
                        category: e.target.value.toLowerCase(),
                      })
                    }
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none appearance-none cursor-pointer text-slate-700"
                  >
                    <option disabled selected>
                      Choose a Category
                    </option>
                    {category &&
                      category.map((c) => (
                        <option key={c.id}>
                          {c.categoryName.charAt(0).toUpperCase() +
                            c.categoryName.slice(1)}
                        </option>
                      ))}
                  </select>
                )}
                {!categoryModul && category?.length > 0 && (
                  <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-400">
                    <Tag size={14} />
                  </div>
                )}
              </div>
            </div>

            {/* Price */}
            <div>
              <label className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                <DollarSign size={16} className="text-blue-600" /> Price ($)
              </label>
              <input
                required
                type="number"
                placeholder="0.00"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none text-slate-800"
                onChange={(e) =>
                  setService({ ...service, price: e.target.value })
                }
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
              <FileText size={16} className="text-blue-600" /> Service
              Description
            </label>
            <textarea
              required
              rows="4"
              placeholder="Entre your Service Details..."
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none resize-none text-slate-800"
              onChange={(e) =>
                setService({ ...service, description: e.target.value })
              }
            ></textarea>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center gap-3 pt-4">
            <button
              type="button"
              onClick={ToggleService}
              className="flex-1 py-3 px-4 border border-slate-200 text-slate-600 font-bold rounded-xl cursor-pointer hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 cursor-pointer bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-100 hover:bg-blue-700 active:scale-[0.98] transition-all"
            >
              Save Service
            </button>
          </div>
        </form>
      </div>

      {categoryModul && (
        <div className="fixed inset-0 z-10000 flex items-center justify-center bg-black/50 p-4">
          {/* القائمة البيضاء */}
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl relative">
            <h3 className="text-lg font-bold mb-4">Add Category</h3>
            <form onSubmit={handelAddCategoryName}>
              <input
                type="text"
                className="w-full border border-gray-300 p-3 rounded-lg mb-4 outline-none focus:border-indigo-600"
                placeholder=" Category Name..."
                onChange={(e) =>
                  setAddCategory({
                    categoryName: e.target.value.toLowerCase().trim(),
                  })
                }
                required
              />

              <div className="flex gap-2">
                <button
                  className="flex-1 py-2 bg-gray-100 rounded-lg cursor-pointer "
                  onClick={() => setCategoryModul(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg disabled:bg-gray-400 cursor-pointer"
                >
                  Save
                  {/* {loading ? "جاري الحفظ..." : "حفظ"} */}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

export default ServiceModal;
