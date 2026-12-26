'use client';

import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Copy,
  PlayCircle,
  Clock,
  Image as ImageIcon,
  Video,
  FileText,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';
import { CmsShell } from '../../../src/components/CmsShell';
import { useAuth } from '../../../src/context/AuthContext';
import { useI18n } from '../../../src/i18n/I18nContext';
import { apiFetch, ApiError, getApiBaseUrl, getStoredTokens } from '../../../src/lib/api';

interface MediaAsset {
  id: string;
  title: string;
  filename: string;
  url: string;
  mimetype: string;
  mediaType: {
    id: string;
    name: string;
  };
}

interface PlaylistItem {
  id: string;
  mediaAssetId: string;
  durationSec: number;
  orderIndex: number;
  mediaAsset: MediaAsset;
}

interface Playlist {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  totalDurationSeconds: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  items?: PlaylistItem[];
}

interface PaginatedResponse {
  data: Playlist[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export default function PlaylistsPage() {
  const { hasPermission } = useAuth();
  const { t } = useI18n();

  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showItemsModal, setShowItemsModal] = useState(false);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);

  // Items modal states
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [availableMedia, setAvailableMedia] = useState<MediaAsset[]>([]);
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState('');
  const [itemDuration, setItemDuration] = useState(10);

  const canCreate = hasPermission('playlist:create') || hasPermission('playlist:manage');
  const canUpdate = hasPermission('playlist:update') || hasPermission('playlist:manage');
  const canDelete = hasPermission('playlist:delete') || hasPermission('playlist:manage');

  useEffect(() => {
    fetchPlaylists();
  }, [currentPage, searchTerm]);

  async function fetchPlaylists() {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '20',
      });
      if (searchTerm) params.append('search', searchTerm);

      const res = await apiFetch<PaginatedResponse>(`/api/v1/playlists?${params}`);
      setPlaylists(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      console.error('Failed to fetch playlists:', err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAvailableMedia() {
    try {
      const response = await apiFetch<{ data: MediaAsset[]; meta?: any }>(`/api/v1/media?limit=100`);
      setAvailableMedia(response.data);
    } catch (err) {
      console.error('Failed to fetch media:', err);
    }
  }

  async function fetchPlaylistItems(playlistId: string) {
    try {
      // Use direct fetch to bypass apiFetch auto-unwrap bug
      const tokens = getStoredTokens();
      const response = await fetch(`${getApiBaseUrl()}/api/v1/playlists/${playlistId}`, {
        headers: {
          'Authorization': `Bearer ${tokens?.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch playlist: ${response.status}`);
      }
      
      const playlist = await response.json();
      console.log('📦 Playlist from direct fetch:', playlist);
      console.log('📦 Items:', playlist.items);
      
      setPlaylistItems(playlist.items || []);
    } catch (err) {
      console.error('Failed to fetch playlist items:', err);
    }
  }

  function openCreateModal() {
    setFormName('');
    setFormDescription('');
    setFormIsActive(true);
    setShowCreateModal(true);
  }

  function openEditModal(playlist: Playlist) {
    setSelectedPlaylist(playlist);
    setFormName(playlist.name);
    setFormDescription(playlist.description || '');
    setFormIsActive(playlist.isActive);
    setShowEditModal(true);
  }

  async function openItemsModal(playlist: Playlist) {
    setSelectedPlaylist(playlist);
    await fetchPlaylistItems(playlist.id);
    await fetchAvailableMedia();
    setShowItemsModal(true);
    setShowAddItemForm(false);
    
    // Debug logs
    console.log('🔍 Debug - canUpdate:', canUpdate);
    console.log('🔍 Debug - playlistItems:', playlistItems);
  }

  async function handleCreate() {
    try {
      await apiFetch('/api/v1/playlists', {
        method: 'POST',
        body: JSON.stringify({
          name: formName,
          description: formDescription || undefined,
          isActive: formIsActive,
        }),
      });
      setShowCreateModal(false);
      fetchPlaylists();
    } catch (err) {
      console.error('Failed to create playlist:', err);
      alert('Failed to create playlist');
    }
  }

  async function handleUpdate() {
    if (!selectedPlaylist) return;
    try {
      await apiFetch(`/api/v1/playlists/${selectedPlaylist.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: formName,
          description: formDescription || undefined,
          isActive: formIsActive,
        }),
      });
      setShowEditModal(false);
      fetchPlaylists();
    } catch (err) {
      console.error('Failed to update playlist:', err);
      alert('Failed to update playlist');
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete playlist "${name}"?`)) return;
    try {
      await apiFetch(`/api/v1/playlists/${id}`, { method: 'DELETE' });
      fetchPlaylists();
    } catch (err) {
      console.error('Failed to delete playlist:', err);
      alert('Failed to delete playlist');
    }
  }

  async function handleClone(playlist: Playlist) {
    try {
      await apiFetch('/api/v1/playlists', {
        method: 'POST',
        body: JSON.stringify({
          name: `${playlist.name} (Copy)`,
          description: playlist.description,
          isActive: false,
        }),
      });
      fetchPlaylists();
    } catch (err) {
      console.error('Failed to clone playlist:', err);
      alert('Failed to clone playlist');
    }
  }

  async function handleAddItem() {
    if (!selectedPlaylist || !selectedMediaId) return;
    try {
      await apiFetch(`/api/v1/playlists/${selectedPlaylist.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          mediaAssetId: selectedMediaId,
          durationSec: itemDuration,
        }),
      });
      await fetchPlaylistItems(selectedPlaylist.id);
      setShowAddItemForm(false);
      setSelectedMediaId('');
      setItemDuration(10);
      fetchPlaylists(); // Refresh to update item count
    } catch (err) {
      console.error('Failed to add item:', err);
      alert('Failed to add item');
    }
  }

  async function handleRemoveItem(itemId: string) {
    if (!selectedPlaylist) return;
    if (!confirm('Remove this item from playlist?')) return;
    try {
      await apiFetch(`/api/v1/playlists/${selectedPlaylist.id}/items/${itemId}`, {
        method: 'DELETE',
      });
      await fetchPlaylistItems(selectedPlaylist.id);
      fetchPlaylists();
    } catch (err) {
      console.error('Failed to remove item:', err);
      alert('Failed to remove item');
    }
  }

  async function handleMoveItem(itemId: string, direction: 'up' | 'down') {
    if (!selectedPlaylist) return;
    const currentIndex = playlistItems.findIndex((item) => item.id === itemId);
    if (currentIndex === -1) return;
    if (direction === 'up' && currentIndex === 0) return;
    if (direction === 'down' && currentIndex === playlistItems.length - 1) return;

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    const reordered = [...playlistItems];
    const [moved] = reordered.splice(currentIndex, 1);
    reordered.splice(newIndex, 0, moved);

    try {
      await apiFetch(`/api/v1/playlists/${selectedPlaylist.id}/items/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          itemIds: reordered.map((item) => item.id),
        }),
      });
      await fetchPlaylistItems(selectedPlaylist.id);
    } catch (err) {
      console.error('Failed to reorder items:', err);
      alert('Failed to reorder items');
    }
  }

  function formatDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function getMediaIcon(mimetype: string) {
    if (mimetype.startsWith('image/')) return <ImageIcon className="w-5 h-5 text-blue-500" />;
    if (mimetype.startsWith('video/')) return <Video className="w-5 h-5 text-purple-500" />;
    return <FileText className="w-5 h-5 text-gray-500" />;
  }

  return (
    <CmsShell requiredPermission="playlist:read">
      <div className="p-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Playlist Management</h1>
          <p className="text-gray-600 mt-1">
            Create and manage media playlists for signage zones
          </p>
        </div>

        {/* Toolbar */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search playlists..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          {canCreate && (
            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Plus className="w-5 h-5" />
              Create Playlist
            </button>
          )}
        </div>

        {/* Stats */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>{total}</strong> playlist{total !== 1 ? 's' : ''} total
          </p>
        </div>

        {/* Playlists Table */}
        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading playlists...</div>
        ) : playlists.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            {searchTerm ? 'No playlists match your search.' : 'No playlists yet. Create one to get started.'}
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                    Items
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase">
                    Updated
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700 uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {playlists.map((playlist) => (
                  <tr key={playlist.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div>
                        <div className="font-medium text-gray-900">{playlist.name}</div>
                        {playlist.description && (
                          <div className="text-sm text-gray-500 mt-1">{playlist.description}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">{playlist.itemCount || 0}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4 text-gray-400" />
                        {formatDuration(playlist.totalDurationSeconds || 0)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          playlist.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {playlist.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(playlist.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openItemsModal(playlist)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Manage Items"
                        >
                          <PlayCircle className="w-5 h-5" />
                        </button>
                        {canUpdate && (
                          <>
                            <button
                              onClick={() => openEditModal(playlist)}
                              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                              title="Edit"
                            >
                              <Edit className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleClone(playlist)}
                              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
                              title="Clone"
                            >
                              <Copy className="w-5 h-5" />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(playlist.id, playlist.name)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Create Playlist</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Morning Promo Playlist"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Optional description..."
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="create-is-active"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                />
                <label htmlFor="create-is-active" className="text-sm text-gray-700">
                  Active
                </label>
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!formName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedPlaylist && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Edit Playlist</h2>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="edit-is-active"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                />
                <label htmlFor="edit-is-active" className="text-sm text-gray-700">
                  Active
                </label>
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdate}
                disabled={!formName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Items Modal */}
      {showItemsModal && selectedPlaylist && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{selectedPlaylist.name}</h2>
                <p className="text-sm text-gray-600 mt-1">
                  {playlistItems.length} item{playlistItems.length !== 1 ? 's' : ''} •{' '}
                  Total duration: {formatDuration(playlistItems.reduce((sum, item) => sum + item.durationSec, 0))}
                </p>
              </div>
              <button
                onClick={() => setShowItemsModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-6 h-6 text-gray-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {playlistItems.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  No items in this playlist yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {playlistItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition"
                    >
                      <div className="flex-shrink-0 text-lg font-semibold text-gray-400 w-8">
                        {index + 1}
                      </div>
                      <div className="flex-shrink-0">
                        {getMediaIcon(item.mediaAsset.mimetype)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-gray-900 truncate">
                          {item.mediaAsset.title}
                        </div>
                        <div className="text-sm text-gray-500 truncate">
                          {item.mediaAsset.filename}
                        </div>
                      </div>
                      <div className="flex-shrink-0 flex items-center gap-1 text-sm text-gray-600">
                        <Clock className="w-4 h-4" />
                        {formatDuration(item.durationSec)}
                      </div>
                      {canUpdate && (
                        <div className="flex-shrink-0 flex items-center gap-1">
                          <button
                            onClick={() => handleMoveItem(item.id, 'up')}
                            disabled={index === 0}
                            className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Up"
                          >
                            <ChevronUp className="w-5 h-5 text-gray-600" />
                          </button>
                          <button
                            onClick={() => handleMoveItem(item.id, 'down')}
                            disabled={index === playlistItems.length - 1}
                            className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Down"
                          >
                            <ChevronDown className="w-5 h-5 text-gray-600" />
                          </button>
                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1 hover:bg-red-50 rounded text-red-600"
                            title="Remove"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add Item Form */}
              {canUpdate && (
                <div className="mt-6 pt-6 border-t border-gray-200">
                  {!showAddItemForm ? (
                    <button
                      onClick={() => setShowAddItemForm(true)}
                      className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-blue-400 hover:text-blue-600 transition"
                    >
                      <Plus className="w-5 h-5 inline mr-2" />
                      Add Media Item
                    </button>
                  ) : (
                    <div className="p-4 bg-gray-50 rounded-lg space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Select Media
                        </label>
                        <select
                          value={selectedMediaId}
                          onChange={(e) => setSelectedMediaId(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">-- Choose media asset --</option>
                          {availableMedia.map((media) => (
                            <option key={media.id} value={media.id}>
                              {media.title} ({media.mediaType.name})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Duration (seconds)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={itemDuration}
                          onChange={(e) => setItemDuration(parseInt(e.target.value) || 10)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setShowAddItemForm(false);
                            setSelectedMediaId('');
                            setItemDuration(10);
                          }}
                          className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-white"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAddItem}
                          disabled={!selectedMediaId}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                          Add Item
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </CmsShell>
  );
}
