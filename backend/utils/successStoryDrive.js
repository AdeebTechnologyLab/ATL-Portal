const { Readable } = require('stream');
const { google } = require('googleapis');
const { getOrCreateFolder, ensurePublicLinkPermission } = require('./googleDrive');

// Success story images live in their own `success-stories` folder inside the
// existing "Adeeb LMS" Drive folder (the same root the assignment uploads use).
const ROOT_FOLDER_NAME = 'Adeeb LMS';
const STORY_FOLDER_NAME = 'success-stories';

let cachedFolderId = null;

const isDriveConfigured = () => Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL &&
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
);

const getDriveClient = () => {
    if (!isDriveConfigured()) return null;
    const auth = new google.auth.JWT({
        email: process.env.GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL,
        key: String(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY).replace(/\\n/g, '\n'),
        scopes: ['https://www.googleapis.com/auth/drive']
    });
    return google.drive({ version: 'v3', auth });
};

const getStoriesFolderId = async (drive) => {
    const configured = process.env.GOOGLE_DRIVE_SUCCESS_STORIES_FOLDER_ID;
    if (configured) return configured;
    if (cachedFolderId) return cachedFolderId;
    const rootId = await getOrCreateFolder(drive, ROOT_FOLDER_NAME);
    cachedFolderId = await getOrCreateFolder(drive, STORY_FOLDER_NAME, rootId);
    return cachedFolderId;
};

/**
 * Upload one image buffer to the Drive `success-stories` folder,
 * make it publicly viewable and return a direct <img>-usable URL.
 */
const uploadSuccessStoryImage = async ({ buffer, filename, mimeType }) => {
    const drive = getDriveClient();
    if (!drive) {
        const error = new Error('Google Drive service account is not configured. Set GOOGLE_SERVICE_ACCOUNT_CLIENT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY in backend/.env');
        error.code = 'DRIVE_NOT_CONFIGURED';
        throw error;
    }

    const folderId = await getStoriesFolderId(drive);
    const safeName = String(filename || 'image').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);

    const created = await drive.files.create({
        requestBody: {
            name: `${Date.now()}-${safeName}`,
            parents: [folderId]
        },
        media: {
            mimeType: mimeType || 'image/jpeg',
            body: Readable.from(buffer)
        },
        fields: 'id,name,mimeType,size'
    });

    await ensurePublicLinkPermission(drive, created.data.id);

    return {
        fileId: created.data.id,
        // lh3 direct image URL — renders inside <img> tags for public files
        url: `https://lh3.googleusercontent.com/d/${created.data.id}`
    };
};

/** Delete a previously uploaded success story image (safe no-op on failure). */
const deleteSuccessStoryImage = async (fileId) => {
    if (!fileId || !isDriveConfigured()) return;
    try {
        const drive = getDriveClient();
        await drive.files.delete({ fileId, supportsAllDrives: true });
    } catch (error) {
        const status = error?.code || error?.response?.status;
        if (status !== 404) {
            console.warn(`Could not delete success story image from Drive (${fileId}):`, error.message);
        }
    }
};

module.exports = {
    isDriveConfigured,
    uploadSuccessStoryImage,
    deleteSuccessStoryImage
};
