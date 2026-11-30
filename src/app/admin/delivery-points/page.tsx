import AdminLayout from "@/components/AdminLayout";
import DeliveryPointsManager from "@/components/DeliveryPointsManager";

export default function AdminDeliveryPointsPage() {
  return (
    <AdminLayout>
      <div className="p-8 bg-slate-50 dark:bg-slate-950 min-h-screen">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Точки доставки</h1>
            <p className="text-slate-500 dark:text-slate-400">
              Справочник точек для выбора при создании слотов в календаре.
            </p>
          </div>
          <DeliveryPointsManager />
        </div>
      </div>
    </AdminLayout>
  );
}