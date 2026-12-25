import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { getLegalConfig } from "./legal.config.js";
import {
  getAccountDeletionSections,
  getPrivacyPolicySections,
  getRefundPolicySections,
  getSupportSections,
  getTermsSections,
  getProgramTermsSections,
} from "./legal.content.js";
import { renderLegalPage, supportFormHtml } from "./legal.template.js";

const pageHandlers = {
  privacy: () => {
    const { title, lastUpdated, sectionsHtml } = getPrivacyPolicySections();
    return renderLegalPage({ title, lastUpdated, bodyHtml: sectionsHtml });
  },
  terms: () => {
    const { title, lastUpdated, sectionsHtml } = getTermsSections();
    return renderLegalPage({ title, lastUpdated, bodyHtml: sectionsHtml });
  },
  support: () => {
    const { title, sectionsHtml } = getSupportSections();
    return renderLegalPage({
      title,
      bodyHtml: sectionsHtml,
      extraBody: supportFormHtml(),
    });
  },
  accountDeletion: () => {
    const { title, sectionsHtml } = getAccountDeletionSections();
    return renderLegalPage({ title, bodyHtml: sectionsHtml });
  },
  refund: () => {
    const { title, lastUpdated, sectionsHtml } = getRefundPolicySections();
    return renderLegalPage({ title, lastUpdated, bodyHtml: sectionsHtml });
  },
};

export const sendPrivacyPage = catchAsync(async (req, res) => {
  res.type("html").send(pageHandlers.privacy());
});

export const sendTermsPage = catchAsync(async (req, res) => {
  res.type("html").send(pageHandlers.terms());
});

export const sendSupportPage = catchAsync(async (req, res) => {
  res.type("html").send(pageHandlers.support());
});

export const sendAccountDeletionPage = catchAsync(async (req, res) => {
  res.type("html").send(pageHandlers.accountDeletion());
});

export const sendRefundPage = catchAsync(async (req, res) => {
  res.type("html").send(pageHandlers.refund());
});

export const getLegalIndex = catchAsync(async (req, res) => {
  const base = `${req.protocol}://${req.get("host")}`;
  const config = getLegalConfig();

  return sendResponse(res, {
    statusCode: 200,
    message: "Legal & support links",
    data: {
      companyName: config.companyName,
      supportEmail: config.supportEmail,
      lastUpdated: config.lastUpdated,
      pages: {
        privacyPolicy: `${base}/privacy-policy`,
        terms: `${base}/terms`,
        termsAndConditions: `${base}/terms-and-conditions`,
        refundPolicy: `${base}/refund-policy`,
        support: `${base}/support`,
        accountDeletion: `${base}/account-deletion`,
      },
    },
  });
});

export const getLegalDocument = (type) =>
  catchAsync(async (req, res) => {
    const map = {
      privacy: getPrivacyPolicySections,
      terms: getTermsSections,
      "program-terms": getProgramTermsSections,
      support: getSupportSections,
      "account-deletion": getAccountDeletionSections,
      refund: getRefundPolicySections,
    };
    const loader = map[type];
    if (!loader) {
      return sendResponse(res, { statusCode: 404, message: "Not found", data: null });
    }
    const doc = loader();
    return sendResponse(res, {
      statusCode: 200,
      message: "OK",
      data: doc,
    });
  });
