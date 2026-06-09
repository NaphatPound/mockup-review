"use client";

import { AddCustomerModal } from "./modals/AddCustomerModal";
import { UnitDetailModal } from "./modals/UnitDetailModal";
import { Toasts } from "./Toasts";

/** Mounted once in the app shell so any page can trigger global modals. */
export function ModalHost() {
  return (
    <>
      <AddCustomerModal />
      <UnitDetailModal />
      <Toasts />
    </>
  );
}
