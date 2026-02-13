public with sharing class DatatableController {
      @AuraEnabled
    public static void updateRecords(List<SObject> data) {
        if (data == null || data.isEmpty()) {
            return;
        }
        try {
            update data;
        } catch (Exception e) {
            throw new AuraHandledException('Database Error: ' + e.getMessage());
        }
    }
}