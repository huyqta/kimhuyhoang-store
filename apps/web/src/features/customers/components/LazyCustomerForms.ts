import { lazyForm } from '../../../components/ui/lazy-form'

export const CreateCustomerForm = lazyForm(async () => (await import('./CustomerForms')).CreateCustomerForm)
export const EditCustomerForm = lazyForm(async () => (await import('./CustomerForms')).EditCustomerForm)
