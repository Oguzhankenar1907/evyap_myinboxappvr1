/**
 * @fileOverview Task Detail Controller Extension for My Inbox
 * @module customer.app.variant1.ext.controller.TaskDetailExt
 * @developer Oğuzhan Kenar
 * @date 2026-04-22
 */
sap.ui.define([
    "sap/ui/core/mvc/ControllerExtension",
    "sap/ui/core/Fragment",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/base/Log"
], function (ControllerExtension, Fragment, Filter, FilterOperator, MessageToast, Log) {
    "use strict";

    return ControllerExtension.extend("customer.app.variant1.ext.controller.TaskDetailExt", {

        override: {
            /**
             * Standart OnInit lifecycle metodu. Global değişkenleri başlatır.
             */
            onInit: function () {
                this._oSasFragment = null;
            },

            /**
             * View render edildikten sonra custom fragment'ı arayüze basar.
             */
            onAfterRendering: function () {
                this._injectSasOnayciSection();
            }
        },

        /**
         * SAS Onaycılar fragment'ını My Inbox detail view'ına enjekte eder.
         * @private
         */
        _injectSasOnayciSection: function () {
            var oView = this.base.getView();
            if (!oView || this._oSasFragment) {
                return;
            }

            // Detay sayfasındaki ana içerik alanını bul
            var oPage = oView.byId("detail") || oView.byId("page") || oView.byId("detailPage");
            if (!oPage) {
                // ID bulunamazsa content agregasyonunu dene
                var aContent = oView.getContent ? oView.getContent() : [];
                if (aContent.length > 0) {
                    oPage = aContent[0];
                }
            }

            if (!oPage) {
                Log.error("Detail page could not be found. Fragment injection aborted.");
                return;
            }

            Fragment.load({
                id: oView.getId(),
                name: "customer.app.variant1.ext.fragment.SasOnaycilar",
                controller: this
            }).then(function (oFragment) {
                this._oSasFragment = oFragment;
                if (oPage.addContent) {
                    oPage.addContent(oFragment);
                } else if (oPage.addItem) {
                    oPage.addItem(oFragment);
                }
                this._loadSasOnaycilar();
            }.bind(this)).catch(function (oError) {
                Log.error("Fragment yüklenirken hata oluştu: ", oError);
                MessageToast.show("Onaycılar tablosu yüklenemedi.");
            });
        },

        /**
         * Model'den veriyi okuyup context üzerinden EBELN değerini bulur.
         * @private
         */
        _loadSasOnaycilar: function () {
            var oView = this.base.getView();
            var oContext = oView.getBindingContext();

            if (!oContext) {
                Log.warning("Binding context is missing.");
                return;
            }

            var oObject = oContext.getObject();
            // oContext'i de parametre olarak geçiriyoruz (Hata çözümü)
            var sEbeln = this._extractEbeln(oContext, oObject);

            if (!sEbeln) {
                Log.warning("EBELN numarası context içerisinden bulunamadı.");
                return;
            }

            this._filterSasTable(sEbeln);
        },

        /**
         * My Inbox context'inden satınalma belge numarasını (EBELN) çıkarır.
         * @param {sap.ui.model.Context} oContext - Current binding context
         * @param {object} oObject - Bound object data
         * @returns {string|null} sEbeln
         * @private
         */
        _extractEbeln: function (oContext, oObject) {
            if (!oObject) {
                return null;
            }

            // Önce direkt field'lara bak (SAP_Origin + InstanceID)
            if (oObject.SAP__Origin && oObject.InstanceID) {
                var sId = oObject.InstanceID || "";
                if (/^\d{10}$/.test(sId)) {
                    return sId;
                }
            }

            // CustomAttributeData içinde ara
            if (oObject.CustomAttributeData && oObject.CustomAttributeData.results) {
                var aAttrs = oObject.CustomAttributeData.results;
                for (var i = 0; i < aAttrs.length; i++) {
                    var attr = aAttrs[i];
                    if (attr.Name === "EBELN" || attr.Name === "PurchaseOrder" || attr.Name === "Ebeln") {
                        return attr.Value;
                    }
                }
            }

            // URL veya context path'ten regex ile dene
            var sPath = oContext && oContext.getPath ? oContext.getPath() : "";
            var oMatch = sPath.match(/(\d{10})/);
            if (oMatch) {
                return oMatch[1];
            }

            return null;
        },

        /**
         * Bulunan EBELN numarasına göre oData modelini filtreler ve table'ı günceller.
         * @param {string} sEbeln - Satınalma Sipariş Numarası
         * @private
         */
        _filterSasTable: function (sEbeln) {
            var oView = this.base.getView();
            var oTable = oView.byId(oView.getId() + "--sasOnayciTable") || Fragment.byId(oView.getId(), "sasOnayciTable");

            if (!oTable) {
                Log.error("SAS Onaycı tablosu DOM üzerinde bulunamadı.");
                return;
            }

            var oBinding = oTable.getBinding("items");
            if (!oBinding) {
                Log.warning("Tablo için items binding'i bulunamadı.");
                return;
            }

            // OData isteği atılmadan önce kullanıcı deneyimi için Loading durumu aktif edilir
            oTable.setBusy(true);

            // Veriler geldiğinde Loading durumunu kapatmak için event listener eklenir
            oBinding.attachEventOnce("dataReceived", function() {
                oTable.setBusy(false);
            });

            // Filtreyi uygula
            oBinding.filter([
                new Filter("IvEbeln", FilterOperator.EQ, sEbeln)
            ]);
        },

        /**
         * Kullanıcı Refresh butonuna bastığında tabloyu tekrar yükler.
         * @public
         */
        onSasOnayciRefresh: function () {
            this._loadSasOnaycilar();
            
            var oResourceBundle = this.base.getView().getModel("i18n");
            var sMsg = oResourceBundle ? oResourceBundle.getResourceBundle().getText("sasOnayciRefreshMsg") : "Tablo güncelleniyor...";
            
            MessageToast.show(sMsg);
        }

    });
});