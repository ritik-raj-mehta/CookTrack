import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import apiClient from "../../services/api";
import type { RootState } from "../store";
import type { AnalyticsData, ItemsTypes, KitchenData, KitchenMember, ShoppingItem, ShoppingItemInput } from "../../types/KitchenTypes";

const KITCHEN_API = `/api/kitchen`;

export type KitchenStateType = {
  loading: boolean;
  analyticsLoading: boolean;
  message: string | null;
  error: string | null;
  kitchenData: KitchenData | null;
  kitchenItems: ItemsTypes[];
  shoppingItems: ShoppingItem[];
  members: KitchenMember[];
  analyticsData: AnalyticsData | null;
};

const initialState: KitchenStateType = {
  loading: false,
  analyticsLoading: false,
  message: null,
  error: null,
  kitchenData: null,
  kitchenItems: [],
  shoppingItems: [],
  members: [],
  analyticsData: null,
};

export const fetchKitchenData = createAsyncThunk(
  "kitchen/fetchKitchenData",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId, userId } = state.auth;
      if (!kitchenId || !userId) {
        return rejectWithValue("Kitchen or User ID missing");
      }
      const res = await apiClient.get(
        `${KITCHEN_API}/kitchen/${kitchenId}/${userId}`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Fetching kitchen failed");
    }
  }
);

export const fetchAllKitchenItemsByKitchenId = createAsyncThunk(
  "kitchen/kitchenItems",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.get(
        `${KITCHEN_API}/kitchenItems/${kitchenId}`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Fetching kitchen items failed");
    }
  }
);

export const addKitchenItems = createAsyncThunk(
  "kitchen/addKitchenItems",
  async (data: ItemsTypes, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }

      const res = await apiClient.post(
        `${KITCHEN_API}/addItems/${kitchenId}`,
        data
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Items not added successfully");
    }
  }
);

export const addItemsToShoppingCart = createAsyncThunk(
  "kitchen/addItemsToShoppingCart",
  async (data: ShoppingItemInput, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }

      const res = await apiClient.post(
        `${KITCHEN_API}/addShoppingItems/${kitchenId}`,
        data
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Items not added successfully");
    }
  }
);

export const fetchShoppingItems = createAsyncThunk(
  "kitchen/fetchShoppingItems",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.get(
        `${KITCHEN_API}/shoppingItems/${kitchenId}`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Fetching shopping items failed");
    }
  }
);

export const toggleShoppingItemBought = createAsyncThunk(
  "kitchen/toggleShoppingItemBought",
  async (itemId: string, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.patch(
        `${KITCHEN_API}/shoppingItem/${kitchenId}/${itemId}/toggle`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Updating item status failed");
    }
  }
);

export const updateShoppingItem = createAsyncThunk(
  "kitchen/updateShoppingItem",
  async (
    { itemId, data }: { itemId: string; data: Partial<ShoppingItemInput> },
    { rejectWithValue, getState }
  ) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.put(
        `${KITCHEN_API}/shoppingItem/${kitchenId}/${itemId}`,
        data
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to update shopping item");
    }
  }
);

export const deleteShoppingItem = createAsyncThunk(
  "kitchen/deleteShoppingItem",
  async (itemId: string, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.delete(
        `${KITCHEN_API}/shoppingItem/${kitchenId}/${itemId}`
      );
      return { ...res.data, itemId };
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to delete item");
    }
  }
);

export const deleteKitchenItem = createAsyncThunk(
  "kitchen/deleteKitchenItem",
  async (itemId: string, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      const res = await apiClient.delete(
        `${KITCHEN_API}/kitchen/${kitchenId}/item/${itemId}`
      );
      return { ...res.data, itemId };
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to delete item");
    }
  }
);

export const updateKitchenItem = createAsyncThunk(
  "kitchen/updateKitchenItem",
  async (
    { itemId, data }: { itemId: string; data: Partial<ItemsTypes> },
    { rejectWithValue, getState }
  ) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.put(
        `${KITCHEN_API}/kitchen/${kitchenId}/item/${itemId}`,
        data
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to update item");
    }
  }
);

export const fetchKitchenMembers = createAsyncThunk(
  "kitchen/fetchKitchenMembers",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) {
        return rejectWithValue("Kitchen ID missing");
      }
      const res = await apiClient.get(
        `${KITCHEN_API}/members/${kitchenId}`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to fetch members");
    }
  }
);

export const leaveKitchen = createAsyncThunk(
  "kitchen/leaveKitchen",
  async (password: string, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.post(
        `${KITCHEN_API}/leave/${kitchenId}`,
        { password }
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to leave kitchen");
    }
  }
);

export const deleteWholeKitchen = createAsyncThunk(
  "kitchen/deleteWholeKitchen",
  async (
    credentials: { password: string; phoneNumber: string },
    { rejectWithValue, getState }
  ) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.post(
        `${KITCHEN_API}/deleteKitchen/${kitchenId}`,
        credentials
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to delete kitchen");
    }
  }
);

export const removeMemberFromKitchen = createAsyncThunk(
  "kitchen/removeMemberFromKitchen",
  async (
    payload: { targetUserId: string; password: string; phoneNumber: string },
    { rejectWithValue, getState }
  ) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.post(
        `${KITCHEN_API}/removeMember/${kitchenId}/${payload.targetUserId}`,
        { password: payload.password, phoneNumber: payload.phoneNumber }
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to remove member");
    }
  }
);

export const makeMemberAdmin = createAsyncThunk(
  "kitchen/makeMemberAdmin",
  async (targetUserId: string, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.patch(
        `${KITCHEN_API}/makeAdmin/${kitchenId}/${targetUserId}`
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to promote member");
    }
  }
);

export const fetchKitchenAnalytics = createAsyncThunk(
  "kitchen/fetchAnalytics",
  async (_, { rejectWithValue, getState }) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.get(`${KITCHEN_API}/analytics/${kitchenId}`);
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to fetch analytics");
    }
  }
);

export const logItemAction = createAsyncThunk(
  "kitchen/logItemAction",
  async (
    payload: {
      itemId: string;
      action: "consumed" | "wasted";
      quantityUsed?: number;
      unit?: string;
      estimatedCost?: number;
      notes?: string;
    },
    { rejectWithValue, getState }
  ) => {
    try {
      const state = getState() as RootState;
      const { kitchenId } = state.auth;
      if (!kitchenId) return rejectWithValue("Kitchen ID missing");
      const res = await apiClient.post(
        `${KITCHEN_API}/item-action/${kitchenId}/${payload.itemId}`,
        {
          action: payload.action,
          quantityUsed: payload.quantityUsed ?? 1,
          unit: payload.unit,
          estimatedCost: payload.estimatedCost,
          notes: payload.notes,
        }
      );
      return res.data;
    } catch (error) {
      const err = error as AxiosError<{ message?: string }>;
      return rejectWithValue(err.response?.data?.message || "Failed to log item action");
    }
  }
);

export const kitchenSlice = createSlice({
  name: "kitchen",
  initialState,
  reducers: {
    applyRecipeConsumption: (state, action: { payload: ItemsTypes[] }) => {
      const updated = new Map(action.payload.map(item => [item._id, item]));
      state.kitchenItems = state.kitchenItems.map(item => updated.get(item._id) || item);
      if (state.kitchenData?.kitchenItemIds) state.kitchenData.kitchenItemIds = state.kitchenData.kitchenItemIds.map(item => ({ ...item, ...updated.get(item._id) }));
      state.analyticsData = null;
    },
    mergeRecipeShopping: (state, action: { payload: ShoppingItem[] }) => {
      const updated = new Map(state.shoppingItems.map(item => [item._id, item]));
      for (const item of action.payload) updated.set(item._id, item);
      state.shoppingItems = [...updated.values()];
    },
    clearKitchenMessage: (state) => {
      state.message = null;
    },
    clearKitchenError: (state) => {
      state.error = null;
    },
    resetKitchenState: (state) => {
      state.kitchenData = null;
      state.kitchenItems = [];
      state.shoppingItems = [];
      state.members = [];
      state.analyticsData = null;
      state.message = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // fetch kitchen
      .addCase(fetchKitchenData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchKitchenData.fulfilled, (state, action) => {
        state.loading = false;
        state.kitchenData = action.payload?.data || null;
      })
      .addCase(fetchKitchenData.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // fetchallkitchenitems
      .addCase(fetchAllKitchenItemsByKitchenId.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllKitchenItemsByKitchenId.fulfilled, (state, action) => {
        state.loading = false;
        state.kitchenItems = Array.isArray(action.payload?.data) ? action.payload.data : [];
      })
      .addCase(fetchAllKitchenItemsByKitchenId.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
        state.kitchenItems = [];
      })

      // add items
      .addCase(addKitchenItems.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(addKitchenItems.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload?.message || "Items added successfully";
        const added = action.payload?.data;
        if (added) {
          const index = state.kitchenItems.findIndex(item => item._id === added._id);
          if (index >= 0) state.kitchenItems[index] = added;
          else state.kitchenItems.unshift(added);
          if (state.kitchenData?.kitchenItemIds) {
            const kitchenIndex = state.kitchenData.kitchenItemIds.findIndex(item => item._id === added._id);
            if (kitchenIndex >= 0) state.kitchenData.kitchenItemIds[kitchenIndex] = added;
            else state.kitchenData.kitchenItemIds.unshift(added);
          }
        }
        state.analyticsData = null;
      })
      .addCase(addKitchenItems.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // add shopping item
      .addCase(addItemsToShoppingCart.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.message = null;
      })
      .addCase(addItemsToShoppingCart.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload?.message || "Shopping item added successfully";
        if (action.payload?.data) {
          const item = action.payload.data;
          const exists = state.shoppingItems.some((s) => s._id === item._id);
          if (exists) {
            state.shoppingItems = state.shoppingItems.map((s) =>
              s._id === item._id ? item : s
            );
          } else {
            state.shoppingItems = [item, ...state.shoppingItems];
          }
        }
      })
      .addCase(addItemsToShoppingCart.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // fetch shopping items
      .addCase(fetchShoppingItems.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchShoppingItems.fulfilled, (state, action) => {
        state.loading = false;
        state.shoppingItems = Array.isArray(action.payload?.data) ? action.payload.data : [];
      })
      .addCase(fetchShoppingItems.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
        state.shoppingItems = [];
      })

      // toggle shopping item bought
      .addCase(toggleShoppingItemBought.fulfilled, (state, action) => {
        const updated = action.payload?.data;
        if (updated) {
          state.shoppingItems = state.shoppingItems.map((item) =>
            item._id === updated._id ? updated : item
          );
        }
      })

      // update shopping item
      .addCase(updateShoppingItem.fulfilled, (state, action) => {
        const updated = action.payload?.data;
        if (updated) {
          state.shoppingItems = state.shoppingItems.map((item) =>
            item._id === updated._id ? updated : item
          );
        }
      })

      // delete shopping item
      .addCase(deleteShoppingItem.fulfilled, (state, action) => {
        state.shoppingItems = state.shoppingItems.filter(
          (item) => item._id !== action.payload.itemId
        );
      })

      // delete item
      .addCase(deleteKitchenItem.fulfilled, (state, action) => {
        state.kitchenItems = state.kitchenItems.filter(
          (item) => item._id !== action.payload.itemId
        );
        if (state.kitchenData?.kitchenItemIds) {
          state.kitchenData.kitchenItemIds = state.kitchenData.kitchenItemIds.filter(
            (item) => item._id !== action.payload.itemId
          );
        }
      })

      // update item
      .addCase(updateKitchenItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateKitchenItem.fulfilled, (state, action) => {
        state.loading = false;
        const updated = action.payload?.data;
        if (updated) {
          state.kitchenItems = state.kitchenItems.map((item) =>
            item._id === updated._id ? { ...item, ...updated } : item
          );
          if (state.kitchenData?.kitchenItemIds) {
            state.kitchenData.kitchenItemIds = state.kitchenData.kitchenItemIds.map((item) =>
              item._id === updated._id ? { ...item, ...updated } : item
            );
          }
        }
      })
      .addCase(updateKitchenItem.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // fetch members
      .addCase(fetchKitchenMembers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchKitchenMembers.fulfilled, (state, action) => {
        state.loading = false;
        state.members = action.payload?.data?.members || [];
      })
      .addCase(fetchKitchenMembers.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // leave kitchen
      .addCase(leaveKitchen.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(leaveKitchen.fulfilled, (state, action) => {
        state.loading = false;
        state.kitchenData = null;
        state.kitchenItems = [];
        state.shoppingItems = [];
        state.members = [];
        state.message = action.payload?.message || "Left kitchen successfully";
      })
      .addCase(leaveKitchen.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // delete whole kitchen
      .addCase(deleteWholeKitchen.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteWholeKitchen.fulfilled, (state, action) => {
        state.loading = false;
        state.kitchenData = null;
        state.kitchenItems = [];
        state.shoppingItems = [];
        state.members = [];
        state.message = action.payload?.message || "Kitchen permanently deleted";
      })
      .addCase(deleteWholeKitchen.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // make member admin
      .addCase(makeMemberAdmin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(makeMemberAdmin.fulfilled, (state, action) => {
        state.loading = false;
        const updated = action.payload?.data;
        if (updated) {
          state.members = state.members.map((m) =>
            m._id === updated._id ? { ...m, role: "KitchenAdmin" } : m
          );
        }
      })
      .addCase(makeMemberAdmin.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // remove member from kitchen
      .addCase(removeMemberFromKitchen.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(removeMemberFromKitchen.fulfilled, (state, action) => {
        state.loading = false;
        const targetUserId = action.meta.arg.targetUserId;
        state.members = state.members.filter((m) => m._id !== targetUserId);
        state.message = action.payload?.message || "Member removed successfully";
      })
      .addCase(removeMemberFromKitchen.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // fetch kitchen analytics
      .addCase(fetchKitchenAnalytics.pending, (state) => {
        state.analyticsLoading = true;
      })
      .addCase(fetchKitchenAnalytics.fulfilled, (state, action) => {
        state.analyticsLoading = false;
        state.analyticsData = action.payload?.analytics || null;
      })
      .addCase(fetchKitchenAnalytics.rejected, (state, action) => {
        state.analyticsLoading = false;
        state.error = (action.payload as string) || action.error.message || null;
      })

      // log item action
      .addCase(logItemAction.pending, (state) => {
        state.loading = true;
      })
      .addCase(logItemAction.fulfilled, (state, action) => {
        state.loading = false;
        state.message = action.payload?.message || "Action recorded successfully";
        const updated = action.payload?.data;
        if (updated) {
          state.kitchenItems = state.kitchenItems.map(item => item._id === updated._id ? updated : item);
          if (state.kitchenData?.kitchenItemIds) state.kitchenData.kitchenItemIds = state.kitchenData.kitchenItemIds.map(item => item._id === updated._id ? updated : item);
        }
        state.analyticsData = null;
      })
      .addCase(logItemAction.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || action.error.message || null;
      });
  },
});

export const { clearKitchenMessage, clearKitchenError, resetKitchenState, applyRecipeConsumption, mergeRecipeShopping } = kitchenSlice.actions;

export default kitchenSlice.reducer;
