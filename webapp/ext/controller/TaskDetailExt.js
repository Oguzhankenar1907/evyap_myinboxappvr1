sap.ui.define([
    "sap/ui/core/mvc/ControllerExtension",
    "sap/ui/core/Fragment",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], function (ControllerExtension, Fragment, Filter, FilterOperator, MessageToast) {
    "use strict";

    return ControllerExtension.extend("customer.app.variant1.ext.controller.TaskDetailExt", {

        override: {
            onInit: function () {
                this._oSasFragment = null;
            },

            onAfterRendering: function () {
                this._injectSasOnayciSection();
            }
        },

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
                // Fragment yüklenemedi
            });
        },

        _loadSasOnaycilar: function () {
            var oView = this.base.getView();
            var oContext = oView.getBindingContext();

            if (!oContext) {
                return;
            }

            var oObject = oContext.getObject();
            var sEbeln = this._extractEbeln(oObject);

            if (!sEbeln) {
                return;
            }

            this._filterSasTable(sEbeln);
        },

        _extractEbeln: function (oObject) {
            // My Inbox context'inden satınalma belge numarasını çıkar
            // SAP_Origin + InstanceID veya CustomAttribute'lardan gelebilir
            if (!oObject) {
                return null;
            }

            // Önce direkt field'lara bak
            if (oObject.SAP__Origin && oObject.InstanceID) {
                // InstanceID bazen EBELN içerebilir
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

            // URL veya context path'ten dene
            var sPath = oContext.getPath ? oContext.getPath() : "";
            var oMatch = sPath.match(/(\d{10})/);
            if (oMatch) {
                return oMatch[1];
            }

            return null;
        },

        _filterSasTable: function (sEbeln) {
            var oView = this.base.getView();
            var oTable = oView.byId(oView.getId() + "--sasOnayciTable") ||
                         Fragment.byId(oView.getId(), "sasOnayciTable");

            if (!oTable) {
                return;
            }

            var oBinding = oTable.getBinding("items");
            if (!oBinding) {
                return;
            }

            oBinding.filter([
                new Filter("IvEbeln", FilterOperator.EQ, sEbeln)
            ]);
        },

        onSasOnayciRefresh: function () {
            this._loadSasOnaycilar();
            MessageToast.show(this.base.getView().getModel("i18n").getResourceBundle().getText("sasOnayciRefreshMsg"));
        }

    });
});
