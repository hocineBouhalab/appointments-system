import React, { useState, useEffect } from "react";
import { Edit3, Trash2, Package, GripVertical } from "lucide-react";
import { IoCheckmarkCircleOutline, IoCloseOutline, IoTimeOutline } from "react-icons/io5";
import usePackageStore from "../../store/packageStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import useUiStore from "../../store/uiStore";

// dnd-kit imports
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const SortablePackageCard = ({ pkg, handleEdit, handleDelete, activePackage, currency, t, i18n }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: pkg.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 100 : 'auto',
    opacity: isDragging ? 0.8 : 1,
  };

  const calculateSavings = () => {
    if (!pkg.totalOriginalPrice || !pkg.packagePrice) return 0;
    const save = pkg.totalOriginalPrice - pkg.packagePrice;
    return save > 0 ? save : 0;
  };

  const getServiceNames = () => {
    if (!pkg.services || !Array.isArray(pkg.services)) return [];
    return pkg.services.map(s => i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name);
  };

  const serviceNames = getServiceNames();
  const savings = calculateSavings();

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`pkg-card ${!pkg.isActive ? 'disabled' : ''}`}
    >
      {/* Disabled Badge */}
      {!pkg.isActive && (
        <div className="pkg-disabled-badge">{t('common.disabled', 'Disabled')}</div>
      )}

      {/* Card Header */}
      <div className="pkg-card-header">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-white/40 hover:text-white/70 touch-none shrink-0">
            <GripVertical size={18} />
          </div>
          <h3 className="truncate">
            {i18n.language?.startsWith('ar') && pkg.name_ar ? pkg.name_ar : (pkg.name || '').charAt(0).toUpperCase() + (pkg.name || '').slice(1)}
          </h3>
        </div>
        <div className="pkg-header-actions">
          <button
            onClick={() => handleEdit(pkg)}
            className="pkg-header-btn"
            title={t('common.edit', 'Edit')}
          >
            <Edit3 size={16} />
          </button>
          <button
            onClick={() => handleDelete(pkg.id)}
            className="pkg-header-btn danger"
            title={t('common.delete', 'Delete')}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="pkg-card-body">
        {/* Price */}
        <div className="pkg-item">
          <span className="label">{t('packages.packagePrice', 'Package Price')}:</span>
          <span className="value">
            <span className="pkg-price-badge">
              {formatMoney(pkg.packagePrice || 0, currency, i18n.language)}
            </span>
          </span>
        </div>

        {/* Original Price */}
        <div className="pkg-item">
          <span className="label">{t('packages.originalPrice', 'Original')}:</span>
          <span className="value" style={{ textDecoration: 'line-through', color: '#9ca3af' }}>
            {formatMoney(pkg.totalOriginalPrice || 0, currency, i18n.language)}
          </span>
        </div>

        {/* Savings */}
        {savings > 0 && (
          <div className="pkg-item">
            <span className="label">{t('packages.savings', 'Savings')}:</span>
            <span className="value">
              <span className="pkg-savings-badge">
                {formatMoney(savings, currency, i18n.language)}
              </span>
            </span>
          </div>
        )}

        {/* Duration */}
        <div className="pkg-item">
          <span className="label"><IoTimeOutline style={{ display: 'inline', verticalAlign: '-0.1em', marginInlineEnd: '4px', color: '#667eea' }} />{t('services.duration', 'Duration')}:</span>
          <span className="value">
            {pkg.totalDuration || 0} {t('common.minutes', 'min')}
          </span>
        </div>

        {/* Services */}
        <div className="pkg-item" style={{ flexDirection: 'column', gap: '0.5rem' }}>
          <span className="label">{t('packages.servicesIncluded', 'Services Included')} ({pkg.services?.length || 0}):</span>
          <div className="pkg-services-list">
            {serviceNames.slice(0, 4).map((name, idx) => (
              <span key={idx} className="pkg-service-chip">{name}</span>
            ))}
            {serviceNames.length > 4 && (
              <span className="pkg-service-chip">+{serviceNames.length - 4}</span>
            )}
          </div>
        </div>
      </div>

      {/* Card Footer */}
      <div className="pkg-card-footer">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 font-medium">
            {pkg.isActive ? t('services.active', 'Active') : t('services.inactive', 'Inactive')}
          </span>
          <button
            onClick={() => activePackage(pkg.id, pkg.isActive)}
            className={`relative cursor-pointer inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${pkg.isActive ? "bg-gradient-to-r from-indigo-500 to-purple-600" : "bg-gray-200"
              }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${pkg.isActive
                  ? i18n.language?.startsWith('ar')
                    ? "-translate-x-6"
                    : "translate-x-6"
                  : i18n.language?.startsWith('ar')
                    ? "-translate-x-1"
                    : "translate-x-1"
                }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

const PackageCard = () => {
  const { t, i18n } = useTranslation();
  const { showConfirm } = useUiStore();

  const packages = usePackageStore((state) => state.packages);
  const activePackage = usePackageStore((state) => state.activePackage);
  const filteredPackages = usePackageStore((state) => state.filteredPackages);
  const deletePackage = usePackageStore((state) => state.deletePackage);
  const setEditingPackage = usePackageStore((state) => state.setEditingPackage);
  const TogglePackageModul = usePackageStore((state) => state.TogglePackageModul);
  const reorderPackages = usePackageStore((state) => state.reorderPackages);

  const searchFilter = usePackageStore((state) => state.searchFilter);
  const isFilterActive = searchFilter !== "";

  const currency = useAnalyticsStore((state) => state.currency);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = packages.findIndex((s) => s.id === active.id);
      const newIndex = packages.findIndex((s) => s.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        const newOrder = arrayMove(packages, oldIndex, newIndex);
        reorderPackages(newOrder);
      }
    }
  };

  if (!filteredPackages || filteredPackages.length === 0) {
    return (
      <div className="packages-empty-state">
        <Package size={64} className="packages-empty-icon" style={{ display: 'inline' }} />
        <h3>{t('packages.noPackages', 'No packages found')}</h3>
        <p>{t('packages.subtitle', 'Create your first package to get started')}</p>
      </div>
    );
  }

  const handleDelete = (id) => {
    showConfirm({
      title: t('common.delete', 'Delete') + "?",
      text: t('packages.deleteConfirm', 'Are you sure you want to delete this package?'),
      confirmButtonText: t('common.delete', 'Delete'),
      cancelButtonText: t('common.cancel', 'Cancel'),
      onConfirm: () => {
        deletePackage(id);
      },
    });
  };

  const handleEdit = (pkg) => {
    setEditingPackage(pkg);
    TogglePackageModul();
  };

  if (isFilterActive) {
    return (
      <div className="packages-grid">
        {filteredPackages.map((pkg) => (
          <SortablePackageCard key={pkg.id} pkg={pkg} handleEdit={handleEdit} handleDelete={handleDelete} activePackage={activePackage} currency={currency} t={t} i18n={i18n} />
        ))}
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={filteredPackages.map(p => p.id)} strategy={rectSortingStrategy}>
        <div className="packages-grid">
          {filteredPackages.map((pkg) => (
            <SortablePackageCard key={pkg.id} pkg={pkg} handleEdit={handleEdit} handleDelete={handleDelete} activePackage={activePackage} currency={currency} t={t} i18n={i18n} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
};

export default PackageCard;
