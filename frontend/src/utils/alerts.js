import Swal from "sweetalert2";
export const confirmAction = async ({ title, text, confirmText="Confirmar", icon="warning" }) => {
  const r = await Swal.fire({ title, text, icon, showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: "Cancelar" });
  return r.isConfirmed;
};
