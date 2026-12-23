export default function Loading() {
  return (
    <div className="flex items-center justify-center h-[50vh]">
      <div className="relative">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
        <div className="absolute top-0 left-0 h-12 w-12 border-t-2 border-b-2 border-purple-500 animate-ping opacity-30"></div>
      </div>
    </div>
  );
}
