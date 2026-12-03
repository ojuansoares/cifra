import { configureStore } from '@reduxjs/toolkit'
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux'
import { setApiAuthHandlers } from '../api/axios'

import authReducer, { logout } from './slices/authSlice'
import uiReducer from './slices/uiSlice'
import establishmentsReducer from './slices/establishmentsSlice'
import categoriesReducer from './slices/categoriesSlice'
import entriesReducer from './slices/entriesSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    establishments: establishmentsReducer,
    categories: categoriesReducer,
    entries: entriesReducer,
  },
})

setApiAuthHandlers({
  onAuthFailure: () => {
    store.dispatch(logout())
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export const useAppDispatch: () => AppDispatch = useDispatch
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector
