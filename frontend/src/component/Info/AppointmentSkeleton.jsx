const AppointmentSkeleton = () => (
  <div className="appointment-dashboard animate-pulse opacity-70">
    <div className="name-logo">
      <div className="h-10 w-10 rounded-full bg-gray-300"></div>
      <div className="name space-y-2">
        <div className="h-4 w-24 bg-gray-300 rounded"></div>
        <div className="h-3 w-16 bg-gray-200 rounded"></div>
      </div>
    </div>
    <div className="h-4 w-32 bg-gray-200 rounded hidden md:block"></div>
    <div className="h-4 w-20 bg-gray-200 rounded hidden md:block"></div>
    <div className="h-6 w-12 bg-gray-300 rounded"></div>
    <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
  </div>
);

export default AppointmentSkeleton;